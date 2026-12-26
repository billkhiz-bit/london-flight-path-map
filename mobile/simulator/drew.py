"""Says when the app's page drew, from the pictures check.sh took as it opened; fails if it never did.

The first run (2026-12-25) passed a page still white after 15 seconds: the app was running, which was all the script
could ask. A screen with nothing on it makes a far smaller PNG than one with our map (65 to 86 KB against 354 KB or more,
on both phones of that run), so size alone tells them apart, with nothing to install on the build machine.

The time given is the first picture after the LAST blank one, not the first drawn one: the home screen and the splash
come before the white, and are big too. It is a range, because the page drew somewhere between two pictures.

Usage: drew.py <folder> <label>   reads <folder>/<label>-<seconds>s.png
"""
from __future__ import annotations  # the build machine's python3 may be Apple's 3.9

import re
import sys
from pathlib import Path

BLANK_UNDER = 200_000


def verdict(pictures: list[tuple[float, int]]) -> tuple[bool, str]:
    """Whether the page drew, and what to say, from (seconds, bytes) pairs in any order."""
    if not pictures:
        return False, 'no pictures were taken'
    pictures = sorted(pictures)
    blank = [at for at, size in pictures if size < BLANK_UNDER]
    if not blank:
        return True, 'no picture of it was blank'
    if blank[-1] == pictures[-1][0]:
        return False, f'still blank after {blank[-1]:.1f} s'
    drawn = next(at for at, _ in pictures if at > blank[-1])
    return True, f'the page drew between {blank[-1]:.1f} and {drawn:.1f} s after it was opened'


def read(folder: Path, label: str) -> list[tuple[float, int]]:
    name = re.compile(re.escape(label) + r'-(\d+\.\d)s\.png')
    found = ((name.fullmatch(p.name), p) for p in folder.iterdir())
    return [(float(m.group(1)), p.stat().st_size) for m, p in found if m]


def main() -> int:
    folder, label = Path(sys.argv[1]), sys.argv[2]
    drew, words = verdict(read(folder, label))
    print(f'{"ok  " if drew else "FAIL"} {label}: {words}')
    return 0 if drew else 1


if __name__ == '__main__':
    sys.exit(main())
