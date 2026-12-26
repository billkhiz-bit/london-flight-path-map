"""Every server a script here starts answers THIS computer only (audit I-2, 2026-12-26).

Node's `server.listen(port, callback)` and Python's `http.server` answer on every network address unless told otherwise.
Fourteen browser tests did, each serving the whole folder, files git leaves out included, for as long as it ran. The 17
December audit's M-5 fixed the one file it was found in; this holds all of them, and a new one.

    server.listen(PORT, '127.0.0.1', callback)          python -m http.server 8123 --bind 127.0.0.1
"""
import re
import subprocess
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
CODE = ('*.mjs', '*.js', '*.cjs', '*.ts', '*.py', '*.sh', '*.json', '*.yml', '*.yaml', 'Makefile')
LOOPBACK = re.compile(r'''^['"`]127\.0\.0\.1['"`]$''')

# Any `.listen(`, whatever it is called on (`createServer(f).listen(PORT)`, `app.listen(PORT)`), and any of Python's server
# classes (`ThreadingHTTPServer`), its address written out or not: one that cannot be read here is not known to be safe.
NODE = re.compile(r'\.listen\(')
PY_CLASS = re.compile(r'\b\w*(?:HTTPServer|TCPServer)\(\s*(?:\(\s*([^,()]+),|(?=[^\s)]))')
PY_MODULE = re.compile(r'-m\s+http\.server\b[^\n]*')


def arguments(code, start):
    """The arguments of the call whose bracket opens just before `start`, split at the commas between them."""
    depth, out, word = 0, [], ''
    for c in code[start:]:
        if c in ')]}' and depth == 0:
            break
        depth += (c in '([{') - (c in ')]}')
        if c == ',' and depth == 0:
            out.append(word)
            word = ''
        else:
            word += c
    return [a.strip() for a in [*out, word]]


def open_servers(text):
    """(how many servers the text starts, the ones that answer more than this computer)."""
    code = '\n'.join(line for line in text.splitlines() if not re.match(r'\s*(//|#|\*|/\*)', line))
    calls = [arguments(code, m.end()) for m in NODE.finditer(code)]
    found = [(f".listen({', '.join(a)})", a[1] if len(a) > 1 else '') for a in calls]
    found += [(m.group(0), (m.group(1) or '').strip()) for m in PY_CLASS.finditer(code)]
    found += [(m.group(0), "'127.0.0.1'" if re.search(r'--bind[ =]127\.0\.0\.1\b', m.group(0)) else '')
              for m in PY_MODULE.finditer(code)]
    return len(found), [call for call, host in found if not LOOPBACK.match(host)]


class LocalServerTests(unittest.TestCase):
    def test_every_server_answers_this_computer_only(self):
        names = subprocess.run(['git', 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', *CODE],  # noqa: S603, S607
                               cwd=REPO, capture_output=True, check=True).stdout.decode('utf-8').split('\0')
        started, wide = 0, []
        for name in filter(None, names):
            path = REPO / name
            if not path.is_file() or path == Path(__file__).resolve():
                continue
            text = path.read_text(encoding='utf-8', errors='replace')
            if 'listen(' not in text and 'http.server' not in text and 'TCPServer' not in text:
                continue
            n, bad = open_servers(text)
            started += n
            wide += [f'{name}: {call}' for call in bad]
        self.assertGreaterEqual(started, 30, 'the search found too few servers to be reading them')
        self.assertEqual(wide, [], "say '127.0.0.1', or any device on the network can read this folder:\n" + '\n'.join(wide))

    def test_the_rule_knows_an_open_server(self):
        for text, bad in (
            ('server.listen(PORT, r);', 1),
            ('server.listen(PORT);', 1),
            ("server.listen(PORT, '0.0.0.0', r);", 1),
            ("server.listen(\n  0,\n  '127.0.0.1',\n  ok\n);", 0),
            ('createServer(handler).listen(8977);', 1),
            ('app.listen(Number(process.env.PORT) || 8977, () => go(1, 2));', 1),
            ("createServer(handler).listen(Number(process.env.PORT) || 8977, '127.0.0.1', () => go(1, 2));", 0),
            ("ThreadingHTTPServer(('', 8000), H)", 1),
            ('HTTPServer(address, H)', 1),
            ("HTTPServer(('', 8000), H)", 1),
            ("HTTPServer(('127.0.0.1', 8000), H)", 0),
            ('python -m http.server 8123', 1),
            ('python -m http.server "$port" --bind 127.0.0.1 &', 0),
        ):
            with self.subTest(text):
                n, found = open_servers(text)
                self.assertEqual((n, len(found)), (1, bad))


if __name__ == '__main__':
    unittest.main()
