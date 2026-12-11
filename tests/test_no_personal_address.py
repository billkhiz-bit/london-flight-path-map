"""No tracked file names Bill's personal email address (Bill, 2026-12-11, after audit M-7).

The repo is public. Eight lines in seven working notes from May to July carried the personal inbox: sign-up
instructions, an alarm command, the mail-forwarding set-up (which also said every business address forwards to it),
and email drafts' signatures. The business addresses are the ones to publish; a note that needs the personal inbox
says "the personal inbox". The address is held here only as its SHA-256, so this file does not publish it either.
Git history still holds the old lines: rewriting it would need a force-push, which was not asked for.
"""
import hashlib
import re
import subprocess
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
PERSONAL = {'98dc4c4d7d2efee5977cffa1c59f74a0805206e0c9e017671d4e4ab71351da36'}
ADDRESS = re.compile(r'[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+')


def personal_lines(text):
    """The lines of git grep output that hold a personal address."""
    return [line for line in text.splitlines()
            if any(hashlib.sha256(a.lower().encode()).hexdigest() in PERSONAL for a in ADDRESS.findall(line))]


class NoPersonalAddressTests(unittest.TestCase):
    def test_no_tracked_file_names_the_personal_address(self):
        out = subprocess.run(['git', 'grep', '--untracked', '-n', '-I', '-i', '-E', '@gmail[.]com', '--', '.'],  # noqa: S603, S607  (git, fixed arguments)
                             cwd=REPO, capture_output=True, text=True, encoding='utf-8', errors='replace')
        self.assertIn(out.returncode, (0, 1), out.stderr)  # 1 is "no match"; anything else is git failing
        hits = personal_lines(out.stdout)
        if hits:  # self.fail, never assertEqual: its message would print the lines, address and all, into a public CI log
            self.fail(f'{len(hits)} line(s) name the personal address; write "the personal inbox", or a business '
                      'address where one is meant:\n' + '\n'.join(':'.join(h.split(':', 2)[:2]) for h in hits))

    def test_other_gmail_addresses_are_left_alone(self):
        # The Lambdas fold Gmail's dots and plus-tags (mailbox_key); their tests' made-up addresses must not trip this.
        self.assertEqual(personal_lines('backend/tests/x.py:1:alice.b+news@gmail.com'), [])


if __name__ == '__main__':
    unittest.main()
