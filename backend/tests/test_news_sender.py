"""The monthly news sender (backend/lambdas/news/app.py; Bill's picks 2026-11-23). Why each test is here:

  - layout D (Bill's pick 2026-12-01, which replaced layout A) with the fixed subject, every link ours and tagged for
    totals only, nothing remote, the orange only on the dark masthead, the same words in the plain-text part, and an
    item's large fact and its note refused unless they are its own words;
  - an issue file is refused unless its id is its month, its subject is the fixed form and every link is an underflight.app
    page; an issue with nothing new is never sent;
  - a preview goes to ONE address and never reads the list;
  - a send needs the exact confirm words, an approved file and its own month (at most one email a month);
  - only confirmed members, the do-not-email list read before each send, never a member without a working unsubscribe
    link, each member's own link, one-click unsubscribe headers, once each (a re-run sends nothing twice), and one
    failure does not stop the rest;
  - the function has no route, and only the access it needs.

Offline: the module's ddb and ses clients are replaced by an in-memory table and a mock, so the tests read what was
STORED and SENT.
"""
import datetime as dt
import email
import email.policy
import importlib.util
import os
import re
import sys
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

from botocore.exceptions import ClientError

LAMBDAS = Path(__file__).resolve().parent.parent / 'lambdas'
TEMPLATE = LAMBDAS.parent / 'template.yaml'


def load_news():
    alias = 'news_app_under_test'
    if alias in sys.modules:
        return sys.modules[alias]
    os.environ.setdefault('AWS_REGION', 'eu-west-2')
    spec = importlib.util.spec_from_file_location(alias, LAMBDAS / 'news' / 'app.py')
    mod = importlib.util.module_from_spec(spec)
    sys.modules[alias] = mod
    spec.loader.exec_module(mod)
    return mod


class FakeMail:
    """The mail table keyed by `pk`, with the scan, get and put the sender uses; records the order of every read."""

    def __init__(self):
        self.rows = {}
        self.log = []

    def scan(self, TableName, FilterExpression, ExpressionAttributeValues, **_):
        prefix = ExpressionAttributeValues[':p']['S']
        self.log.append(('scan', prefix))
        return {'Items': [r for k, r in sorted(self.rows.items()) if k.startswith(prefix)]}

    def get_item(self, TableName, Key, **_):
        self.log.append(('get', Key['pk']['S']))
        row = self.rows.get(Key['pk']['S'])
        return {'Item': row} if row else {}

    def put_item(self, TableName, Item, ConditionExpression=None, **_):
        pk = Item['pk']['S']
        self.log.append(('put', pk))
        # A member's copy is CLAIMED with a conditional write (audit M-2, 2026-11-27), refused as DynamoDB refuses it.
        if ConditionExpression == 'attribute_not_exists(pk)' and pk in self.rows:
            raise ClientError({'Error': {'Code': 'ConditionalCheckFailedException'}}, 'PutItem')
        self.rows[pk] = Item
        return {}

    def delete_item(self, TableName, Key, **_):
        self.log.append(('delete', Key['pk']['S']))
        self.rows.pop(Key['pk']['S'], None)
        return {}

    def member(self, email, token='', consent=True):
        row = {'pk': {'S': f'updates#{email}'}, 'email': {'S': email}}
        if consent:
            row['consent'] = {'S': 'news-v2 (2026-11-22): News by email. New cities and new data. At most one email a month.'}
        if token:
            row['unsubToken'] = {'S': token}
        self.rows[f'updates#{email}'] = row


ISSUE = {
    'id': '2026-12', 'approved': True, 'subject': 'Underflight news: December 2026', 'heading': "What's new this month",
    'intro': 'Two changes.',
    'items': [
        {'topic': 'Planes overhead', 'title': 'Planes overhead now runs to September 2026', 'fact': 'September 2026',
         'factNote': 'nine airports', 'body': 'Nine airports.',
         'link': 'https://underflight.app/planes-overhead/', 'label': 'See the planes'},
        {'title': 'House prices to September 2026', 'body': 'The UK House Price Index for September.',
         'link': 'https://underflight.app/area/', 'label': 'Browse council areas'},
    ],
}
TOKEN_A = 'A' * 43
TOKEN_E = 'E' * 43
DECEMBER = dt.date(2026, 12, 3)


class NewsBase(unittest.TestCase):
    def setUp(self):
        self.app = load_news()
        self.db = FakeMail()
        self.ses = MagicMock()
        self.patches = [patch.object(self.app, 'ddb', self.db), patch.object(self.app, 'ses', self.ses)]
        for p in self.patches:
            p.start()

    def tearDown(self):
        for p in self.patches:
            p.stop()

    def sent(self):
        """[(to, parsed message)] for every email the mock SES was asked to send."""
        out = []
        for call in self.ses.send_email.call_args_list:
            kw = call.kwargs
            # The modern parser unfolds headers as a mail app does.
            out.append((kw['Destination']['ToAddresses'][0],
                        email.message_from_bytes(kw['Content']['Raw']['Data'], policy=email.policy.default)))
        return out

    @staticmethod
    def part(msg, kind):
        for p in msg.walk():
            if p.get_content_type() == f'text/{kind}':
                return p.get_payload(decode=True).decode('utf-8')
        return ''


class RenderTests(NewsBase):
    def test_layout_d_every_link_ours_and_tagged_nothing_remote(self):
        subject, text, page = self.app.render(ISSUE, TOKEN_A)
        self.assertEqual(subject, 'Underflight news: December 2026')
        for item in ISSUE['items']:
            for key in ('title', 'body', 'label', 'fact', 'factNote'):
                if key in item:
                    self.assertIn(item[key], page)
                    self.assertIn(item[key], text, 'the plain-text part carries the same words')
        self.assertIn('Planes overhead', page)
        self.assertIn('PLANES OVERHEAD', text, 'the topic, in the plain-text part too')
        self.assertIn('In this issue', page)
        # The orange sits on the dark masthead only: small orange text on a light ground is 2.7:1, under 4.5:1.
        self.assertEqual(page.count(self.app.ORANGE), 1)
        self.assertRegex(page, rf'background:{self.app.DARK}[^<]*<table.*?color:{self.app.ORANGE}')
        # The cards take their grounds in turn: the first peach, the second white.
        cards = re.findall(r'bgcolor="(#[0-9a-f]{6})" style="background:\1;border:1px solid', page)
        self.assertEqual(cards, [self.app.TINT, self.app.WHITE])
        hrefs = re.findall(r'href="([^"]+)"', page)
        self.assertTrue(hrefs)
        for h in hrefs:
            self.assertTrue(h.startswith('https://underflight.app'), h)
        for item in ISSUE['items']:
            self.assertIn(item['link'] + '?utm_source=news&amp;utm_medium=email&amp;utm_campaign=2026-12', page)
        for banned in ('<img', 'src=', 'url(', '@import', '<script', '<link'):
            self.assertNotIn(banned, page.lower(), banned)
        self.assertIn(f'https://underflight.app/v1/signup/unsubscribe?token={TOKEN_A}', text)

    def test_every_word_is_escaped(self):
        issue = {**ISSUE, 'items': [{**ISSUE['items'][0], 'body': '<b>bold</b> & more'}]}
        _s, _t, page = self.app.render(issue, TOKEN_A)
        self.assertIn('&lt;b&gt;bold&lt;/b&gt; &amp; more', page)
        self.assertNotIn('<b>bold</b>', page)

    def test_the_month_and_each_change_are_headings(self):
        # Audit 2026-12-04 I-3 (WCAG 1.3.1): bold divs left a screen reader no way to move between the changes, and the
        # 20px fact read louder than its 18px title. The look is unchanged: same inline styles, the default margin zeroed.
        _s, _t, page = self.app.render(ISSUE, TOKEN_A)
        self.assertEqual(re.findall(r'<h1 style="margin:0;[^"]*">([^<]*)</h1>', page), ['December 2026'])
        self.assertEqual(re.findall(r'<h2 style="margin:0;[^"]*">([^<]*)</h2>', page),
                         [item['title'] for item in ISSUE['items']])
        self.assertEqual(len(re.findall(r'<h[1-6][ >]', page)), 1 + len(ISSUE['items']), 'no other heading')

    def test_the_language_survives_a_mail_app_that_strips_the_head(self):
        # Audit 2026-12-04 M-1 (WCAG 3.1.1): Gmail drops <html>, <head> and <body>, so the lang rides on the outer table.
        _s, _t, page = self.app.render(ISSUE, TOKEN_A)
        self.assertIn('<html lang="en-GB">', page)
        body = page.split('<body', 1)[1]
        self.assertRegex(body, r'^[^>]*>\s*<table [^>]*lang="en-GB"')


class IssueFileTests(NewsBase):
    def write(self, name, data):
        import json
        d = Path(self.tmp.name)
        (d / name).write_text(json.dumps(data), encoding='utf-8')

    def setUp(self):
        super().setUp()
        import tempfile
        self.tmp = tempfile.TemporaryDirectory()
        self.p_issues = patch.object(self.app, 'ISSUES', Path(self.tmp.name))
        self.p_issues.start()

    def tearDown(self):
        self.p_issues.stop()
        self.tmp.cleanup()
        super().tearDown()

    def refused(self, data, issue_id='2026-12'):
        self.write(f'{issue_id}.json', data)
        with self.assertRaises(self.app.Refused):
            self.app.load_issue(issue_id)

    def test_a_good_file_loads(self):
        self.write('2026-12.json', ISSUE)
        self.assertEqual(self.app.load_issue('2026-12')['id'], '2026-12')

    def test_refusals(self):
        self.refused({**ISSUE, 'subject': 'Big news from Underflight!'})
        self.refused({**ISSUE, 'id': '2026-11'})
        self.refused({**ISSUE, 'items': []})
        self.refused({**ISSUE, 'items': [{**ISSUE['items'][0], 'link': 'https://example.com/'}]})
        self.refused({**ISSUE, 'items': [{**ISSUE['items'][0], 'link': 'http://underflight.app/'}]})
        self.refused({**ISSUE, 'items': [{**ISSUE['items'][0], 'link': 'https://underflight.app/?x=1'}]})
        self.refused({**ISSUE, 'items': [{**ISSUE['items'][0], 'label': ''}]})
        with self.assertRaises(self.app.Refused):
            self.app.load_issue('December')

    def test_a_fact_is_its_own_items_words(self):
        """Layout D sets a fact in large type: it may say nothing its change does not (case aside)."""
        first = ISSUE['items'][0]
        self.refused({**ISSUE, 'items': [{**first, 'fact': 'Twelve airports'}]})
        self.refused({**ISSUE, 'items': [{**first, 'factNote': 'every UK airport'}]})
        bare = {k: v for k, v in first.items() if k != 'fact'}
        self.refused({**ISSUE, 'items': [bare]})  # a note with no fact
        self.refused({**ISSUE, 'items': [{**first, 'topic': ' '}]})
        self.refused({**ISSUE, 'items': [{**first, 'fact': ''}]})
        self.write('2026-12.json', {**ISSUE, 'items': [{**first, 'fact': 'SEPTEMBER 2026'}]})
        self.assertEqual(self.app.load_issue('2026-12')['items'][0]['fact'], 'SEPTEMBER 2026')

    def test_the_real_first_issue_loads(self):
        with patch.object(self.app, 'ISSUES', LAMBDAS / 'news' / 'issues'):
            issue = self.app.load_issue('2026-12')
        # It shipped unapproved (1 Dec); Bill approved it on 2 Dec with the air item added. Only a real boolean counts:
        # send() refuses anything but `True`, so a string "true" would sit unsent.
        self.assertIn(issue.get('approved'), (True, False))
        self.assertIs(type(issue.get('approved')), bool)
        # Layout D: every change has its topic and its fact (load_issue held each fact to its own words above).
        self.assertTrue(all(item.get('topic') and item.get('fact') for item in issue['items']))


class PreviewTests(NewsBase):
    def test_one_copy_to_one_address_and_the_list_is_never_read(self):
        self.db.member('a@example.com', TOKEN_A)
        out = self.app.preview(ISSUE, 'bill@example.com')
        self.assertEqual(out['sent'], 1)
        sent = self.sent()
        self.assertEqual([to for to, _ in sent], ['bill@example.com'])
        self.assertTrue(sent[0][1]['Subject'].startswith('[Preview] Underflight news: December 2026'))
        self.assertFalse([e for e in self.db.log if e[0] == 'scan'], 'a preview must never read the list')

    def test_a_preview_needs_an_address(self):
        with self.assertRaises(self.app.Refused):
            self.app.preview(ISSUE, None)
        self.ses.send_email.assert_not_called()

    def test_no_email_goes_out_without_a_full_https_site(self):
        # Audit 2026-12-04 M-2: an empty ConfirmUrlBase (OPERATIONS s3.9's rollback) would leave every unsubscribe link
        # relative, in the page, the text and List-Unsubscribe: no click and no one-click would work.
        self.db.member('a@example.com', TOKEN_A)
        for site in ('', 'http://underflight.app', '/v1'):
            with patch.object(self.app, 'SITE', site):
                with self.assertRaises(self.app.Refused):
                    self.app.preview(ISSUE, 'bill@example.com')
                with self.assertRaises(self.app.Refused):
                    self.app.send(ISSUE, 'send 2026-12', today=DECEMBER, pause=0)
        self.ses.send_email.assert_not_called()


class SendGateTests(NewsBase):
    def setUp(self):
        super().setUp()
        self.db.member('a@example.com', TOKEN_A)

    def test_the_exact_confirm_words(self):
        for confirm in (None, 'yes', 'send 2026-11', 'SEND 2026-12'):
            with self.assertRaises(self.app.Refused):
                self.app.send(ISSUE, confirm, today=DECEMBER, pause=0)
        self.ses.send_email.assert_not_called()

    def test_an_unapproved_issue(self):
        with self.assertRaises(self.app.Refused):
            self.app.send({**ISSUE, 'approved': False}, 'send 2026-12', today=DECEMBER, pause=0)
        self.ses.send_email.assert_not_called()

    def test_only_in_its_own_month(self):
        for day in (dt.date(2026, 11, 30), dt.date(2027, 1, 1)):
            with self.assertRaises(self.app.Refused):
                self.app.send(ISSUE, 'send 2026-12', today=day, pause=0)
        self.ses.send_email.assert_not_called()

    def test_the_handler_says_why_in_words(self):
        out = self.app.handler({'issue': '2026-12', 'mode': 'shout'}, None)
        self.assertEqual(out['sent'], 0)
        self.assertIn('refused', out)


class SendTests(NewsBase):
    def setUp(self):
        super().setUp()
        self.db.member('a@example.com', TOKEN_A)
        self.db.member('b@example.com', 'B' * 43)
        self.db.rows['suppress#b@example.com'] = {'pk': {'S': 'suppress#b@example.com'}}
        self.db.member('c@example.com', 'C' * 43, consent=False)
        self.db.member('d@example.com', '')
        self.db.member('e@example.com', TOKEN_E)

    def sent_row(self, who):
        return f"sent#{self.app.sent_key('2026-12', who)}"

    def test_confirmed_members_only_once_each(self):
        out = self.app.send(ISSUE, 'send 2026-12', today=DECEMBER, pause=0)
        self.assertEqual([to for to, _ in self.sent()], ['a@example.com', 'e@example.com'])
        self.assertEqual((out['sent'], out['do_not_email'], out['no_token'], out['already'], out['failed']), (2, 1, 1, 0, 0))
        self.assertIn(self.sent_row('a@example.com'), self.db.rows)
        again = self.app.send(ISSUE, 'send 2026-12', today=DECEMBER, pause=0)
        self.assertEqual((again['sent'], again['already']), (0, 2), 'a re-run sends nothing twice')
        self.assertEqual(len(self.sent()), 2)

    def test_the_do_not_email_list_is_read_before_each_send(self):
        self.app.send(ISSUE, 'send 2026-12', today=DECEMBER, pause=0)
        for who in ('a@example.com', 'e@example.com'):
            reads = [k for op, k in self.db.log if op == 'get']
            self.assertIn(f'suppress#{who}', reads)
            put_at = self.db.log.index(('put', self.sent_row(who)))
            self.assertLess(self.db.log.index(('get', f'suppress#{who}')), put_at)

    def test_a_listed_inbox_stops_its_other_forms(self):
        # Audit I-2, 2026-11-27: the list is read by the address AND its inbox, so a tagged or dotted Gmail form of an
        # address that said stop hears nothing either.
        self.db.member('a.lice+news@gmail.com', 'F' * 43)
        self.db.rows['suppress#alice@gmail.com'] = {'pk': {'S': 'suppress#alice@gmail.com'}}
        out = self.app.send(ISSUE, 'send 2026-12', today=DECEMBER, pause=0)
        self.assertNotIn('a.lice+news@gmail.com', [to for to, _ in self.sent()])
        self.assertEqual(out['do_not_email'], 2)

    def test_the_sent_record_names_no_address_and_expires_after_the_month(self):
        # Audit I-3, 2026-11-27: these rows outlived an unsubscribe with the address in them. Now a hash, gone a week
        # after the issue's month (MailTable's TTL on expiresAt).
        self.app.send(ISSUE, 'send 2026-12', today=DECEMBER, pause=0)
        sent = {k: r for k, r in self.db.rows.items() if k.startswith('sent#')}
        self.assertEqual(len(sent), 2)
        for key, row in sent.items():
            self.assertNotIn('@', key, 'a sent record must not hold the address')
            self.assertNotIn('email', row)
            self.assertEqual(int(row['expiresAt']['N']),
                             int(dt.datetime(2027, 1, 8, tzinfo=dt.UTC).timestamp()), key)

    def test_a_copy_already_claimed_is_never_sent_again(self):
        # Audit M-2, 2026-11-27: the claim comes BEFORE SES, so a run alongside another, or after a write that failed,
        # can never send a second copy.
        self.db.rows[self.sent_row('a@example.com')] = {'pk': {'S': self.sent_row('a@example.com')}}
        order = []
        self.ses.send_email.side_effect = lambda **kw: order.append(('ses', kw['Destination']['ToAddresses'][0])) or {}
        out = self.app.send(ISSUE, 'send 2026-12', today=DECEMBER, pause=0)
        self.assertEqual([to for _, to in order], ['e@example.com'])
        self.assertEqual((out['sent'], out['already']), (1, 1))
        claim_at = self.db.log.index(('put', self.sent_row('e@example.com')))
        self.assertLess(claim_at, len(self.db.log), 'the claim is written')
        # botocore reads max_attempts as RETRIES (N + 1 in all), so "never retried" is total_max_attempts 1.
        self.assertEqual(self.app._SES_BOTO.retries, {'total_max_attempts': 1, 'mode': 'standard'},
                         'SES is never retried: a timed-out send may have gone')

    def test_each_member_gets_their_own_link_and_the_one_click_headers(self):
        self.app.send(ISSUE, 'send 2026-12', today=DECEMBER, pause=0)
        by = dict(self.sent())
        for who, mine, theirs in (('a@example.com', TOKEN_A, TOKEN_E), ('e@example.com', TOKEN_E, TOKEN_A)):
            msg = by[who]
            self.assertEqual(msg['List-Unsubscribe'], f'<https://underflight.app/v1/signup/unsubscribe?token={mine}>')
            self.assertEqual(msg['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click')
            self.assertEqual(msg['Reply-To'], 'Underflight <support@skyscore.co.uk>')
            self.assertEqual(msg['Subject'], 'Underflight news: December 2026')
            for kind in ('plain', 'html'):
                body = self.part(msg, kind)
                self.assertIn(mine, body)
                self.assertNotIn(theirs, body)

    def test_the_one_click_header_leaves_as_one_plain_line(self):
        # Audit 2026-12-04 I-1: the header is ~96 characters without a space, and the SMTP policy's 78-character fold
        # could only break it as RFC 2047 encoded words, which a structured field may not hold (RFC 8058 needs a plain
        # <https://...>). The parsed check above decodes them first, so read the RAW bytes as a mail server gets them.
        self.app.send(ISSUE, 'send 2026-12', today=DECEMBER, pause=0)
        raws = [c.kwargs['Content']['Raw']['Data'] for c in self.ses.send_email.call_args_list]
        self.assertEqual(len(raws), 2)
        for raw, token in zip(raws, (TOKEN_A, TOKEN_E), strict=True):
            head = raw.split(b'\r\n\r\n', 1)[0].decode('ascii')
            self.assertNotIn('=?', head, 'no encoded words in any header')
            want = f'List-Unsubscribe: <https://underflight.app/v1/signup/unsubscribe?token={token}>'
            self.assertIn(want, head.split('\r\n'), 'the whole header on one line')
            self.assertIn('List-Unsubscribe-Post: List-Unsubscribe=One-Click', head.split('\r\n'))
            for line in raw.split(b'\r\n'):
                self.assertLessEqual(len(line), 998, 'RFC 5322 line limit')

    def test_it_stops_with_time_in_hand_and_the_next_run_carries_on(self):
        left = iter([20000, 4000])  # time for one member, then under the 5 s it keeps in hand
        out = self.app.send(ISSUE, 'send 2026-12', today=DECEMBER, pause=0, ms_left=lambda: next(left))
        self.assertTrue(out['stopped_early'])
        self.assertEqual([to for to, _ in self.sent()], ['a@example.com'])
        again = self.app.send(ISSUE, 'send 2026-12', today=DECEMBER, pause=0, ms_left=lambda: 20000)
        self.assertFalse(again['stopped_early'])
        self.assertEqual([to for to, _ in self.sent()], ['a@example.com', 'e@example.com'], 'each member once')

    def test_one_failure_does_not_stop_the_rest_and_is_sent_on_the_rerun(self):
        calls = {'n': 0}

        def flaky(**_):
            calls['n'] += 1
            if calls['n'] == 1:
                raise ClientError({'Error': {'Code': 'Throttling'}}, 'SendEmail')
            return {}

        self.ses.send_email.side_effect = flaky
        out = self.app.send(ISSUE, 'send 2026-12', today=DECEMBER, pause=0)
        self.assertEqual((out['sent'], out['failed']), (1, 1))
        self.assertNotIn(self.sent_row('a@example.com'), self.db.rows, 'a failed send gives its claim back, so a re-run sends it')
        self.ses.send_email.side_effect = None
        again = self.app.send(ISSUE, 'send 2026-12', today=DECEMBER, pause=0)
        self.assertEqual((again['sent'], again['already']), (1, 1))


class TemplateTests(unittest.TestCase):
    def block(self):
        text = TEMPLATE.read_text(encoding='utf-8')
        m = re.search(r'\n  NewsFunction:\n(.*?)(?=\n  [A-Za-z]+:\n)', text, re.S)
        self.assertIsNotNone(m, 'NewsFunction is missing from the template')
        return m.group(1)

    def test_no_route_and_only_what_it_needs(self):
        b = self.block()
        self.assertIn('CodeUri: lambdas/news/', b)
        self.assertNotIn('Events:', b, 'the sender has no route: Bill triggers it from the console')
        self.assertIn('MAIL_TABLE: !Ref MailTable', b)
        self.assertIn('ses:SendEmail', b)
        self.assertIn('Resource: !GetAtt MailTable.Arn', b)
        for other in ('SignupsTable', 'SignupPendingTable', 'apigateway:', 'bedrock:', 'lambda:InvokeFunction'):
            self.assertNotIn(other, b, other)

    def test_a_raw_send_has_the_raw_right(self):
        # 2026-12-01, Bill's first preview: AccessDenied on ses:SendRawEmail. The sender passes Content={'Raw': ...} (its
        # own MIME, for the RFC 8058 unsubscribe headers), and SES checks SendRawEmail for that, not SendEmail. Read from
        # the code, so the right follows the call.
        code = (LAMBDAS / 'news' / 'app.py').read_text(encoding='utf-8')
        self.assertRegex(code, r"ses\.send_email\([^)]*Content=\{'Raw'", 'the sender sends its own MIME')
        self.assertIn('- ses:SendRawEmail', self.block())

    def test_its_table_rights_are_the_calls_it_makes(self):
        # Audit M-4, 2026-11-27: DynamoDBCrudPolicy also gave Query, UpdateItem, the batch calls and DescribeTable on
        # the mail list. The statement names exactly the calls app.py makes, read from the code, so a new call needs
        # its right here (a missing right is an AccessDenied on Bill's run, which no other test would see).
        code = (LAMBDAS / 'news' / 'app.py').read_text(encoding='utf-8')
        calls = {''.join(w.title() for w in m.split('_')) for m in re.findall(r'\bddb\.([a-z_]+)\(', code)}
        b = self.block()
        self.assertNotRegex(b, r'\n +- DynamoDB[A-Za-z]*Policy:', 'a SAM policy template grants more than the calls made')
        self.assertEqual(set(re.findall(r'- dynamodb:([A-Za-z]+)', b)), calls)
        self.assertEqual(calls, {'Scan', 'GetItem', 'PutItem', 'DeleteItem'})

    def test_its_logs_expire_as_privacy_says_and_its_records_expire(self):
        # Audit M-1, 2026-11-27: made by the template with 30 days BEFORE the first run (Lambda's own group never
        # expires); and I-3: MailTable expires the sent# rows on expiresAt.
        text = TEMPLATE.read_text(encoding='utf-8')
        group = re.search(r'\n  NewsLogGroup:\n(.*?)(?=\n  [A-Za-z]+:\n|\n\n  #)', text, re.S)
        self.assertIsNotNone(group, 'NewsLogGroup is missing: its first run would make a log group that never expires')
        self.assertIn("LogGroupName: !Sub '/aws/lambda/${NewsFunction}'", group.group(1))
        self.assertIn('RetentionInDays: 30', group.group(1))
        mail = re.search(r'\n  MailTable:\n(.*?)(?=\n  [A-Za-z]+:\n|\n\n  #)', text, re.S)
        self.assertIsNotNone(mail)
        self.assertRegex(mail.group(1), r'TimeToLiveSpecification:\s+AttributeName: expiresAt\s+Enabled: true')

    def test_the_send_notes_keep_the_privacy_policys_promise(self):
        # Audit M-4, 2026-12-04 (Bill's pick A): privacy s2a (#news-send-notes) promises each sent# note is deleted
        # "within about two weeks of the end of the month the email went out". DynamoDB's TTL sweep takes up to a few
        # days after expiresAt, so expiresAt itself must fall no more than 8 days past the month's end: a longer
        # sent_expires() would quietly break the promise, and a reworded clause must keep naming the notes.
        news = load_news()
        for iid, last in (('2026-12', dt.datetime(2026, 12, 31, tzinfo=dt.UTC)),
                          ('2027-02', dt.datetime(2027, 2, 28, tzinfo=dt.UTC))):
            days = (dt.datetime.fromtimestamp(news.sent_expires(iid), tz=dt.UTC) - last).days
            self.assertTrue(1 <= days <= 8, f'{iid}: the notes expire {days} days after the month, past the promise')
        privacy = (LAMBDAS.parent.parent / 'privacy.html').read_text(encoding='utf-8')
        clause = re.search(r'<span id="news-send-notes">(.*?)</span>', privacy, re.S)
        self.assertIsNotNone(clause, 'privacy s2a no longer names the send notes (#news-send-notes)')
        said = ' '.join(clause.group(1).split())
        for words in ('one-way hash of your address', 'personal data', 'within about two weeks of the end of the month',
                      'even if you unsubscribe'):
            self.assertIn(words, said)
