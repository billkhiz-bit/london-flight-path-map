# Audit Report — Sky Score

**Date:** 2026-12-04 · **Code:** master `50f3a0f4` (live) plus the uncommitted December news issue and QR-reader test fix · **Previous:** `AUDIT_REPORT_2026-11-27.md`

Three read-only reviewers in parallel (code review, security, frontend design and accessibility), each told to skip what
the 23 and 27 Nov audits found, fixed or accepted, and to read CLAUDE.md and the must-not-undo list first. They ran while a
full preflight held the clone, so this pass read code and reproduced offline; the live-page and axe checks were run by the
session afterwards (see "Live checks"). Every Important finding was re-checked in the session before it was written here:
I-1 by building a real message with the sender's own `message()`, I-2 by reading the score path and two live DynamoDB rows,
I-3 by reading `render()`.

**Scope:** the 18 commits since `b74d2458` (27 Nov to 1 Dec: the news sender's own MIME and layout D, the 2025 air roll to
DEFRA's CMAQ-Urban model, the score API's 404 kinds and /api/'s "Got a 404?" fold, the street report's "past its far end",
the AIRAC 2026-11-26 roll, the planes pages' news line, the preflight port fix, html-validate 11, cross-spawn) and the
working tree, then the 9 Lambdas, `index.html`, `home/index.html`, `js/*.mjs` and `sw.js` where the last two audits did not
reach. `npm audit --omit=dev`: 0 (root and mobile/). The full mobile/ tree still has 6 vulnerable dev packages (critical
cross-spawn 7.0.6, high tar 7.5.22, moderate glob, minimatch, rimraf): fixed, apart from tar, on branch `mobile-deps-2026-12`.

## Critical Issues

None.

## Important Issues

| # | Issue | File:Line | Category |
|---|-------|-----------|----------|
| I-1 | The news email's `List-Unsubscribe` header leaves as RFC 2047 encoded words (`=?utf-8?q?=3Chttps=3A//skyscore=2Eco=2Euk/...?=`, three lines): the value is ~96 characters with no space, and the SMTP policy (78) can only fold it by encoding. Encoded words are not allowed in a structured field, and RFC 8058 needs a plain `<https://...>`, so Gmail's and Yahoo's one-click unsubscribe will likely not work on any send (the shortest token gives 91 characters). The test parsed with `email.policy.default`, which decodes the words first: a lucky decode. Reproduced in the session on the real `message()`. | `backend/lambdas/news/app.py:282`, `:288`; `backend/tests/test_news_sender.py:121-123` | Code |
| I-2 | `/v1/score?includeTerminated=true` (and batch with the flag) returns a terminated postcode's air figures from the first load (DEFRA's 2022 PCM maps) under the source line "CMAQ-Urban, annual mean 2025" and a provenance period of 2025: both air reloads ran `--live-only`, and nothing checks `_terminated` before `build_environment`. ROADMAP's note that those rows are "unreachable by any endpoint" is wrong. Live rows: TW9 1AR (terminated 2018) NO2 16.17, TW9 1AN (1995) 16.65, beside live TW9 3PZ's 14.85. Narrow (an opt-in flag on the keyed API) but a mislabelled figure on the paid product. Same root: `docs/lessons/architecture.md:74` says /v1/score never reads `roadLdenDb`; it reports it. | `backend/lambdas/score/app.py:9775`, `:9946`, `:11541-11546`; `scripts/load_defra_air_quality.py:141` | Code |
| I-3 | The news email has no heading markup: the month is a 28px `<div>`, each change's title an 18px `<div>`, "In this issue" a `<div>`. A screen-reader user in Outlook, Apple Mail or the Gmail app cannot move between the five changes by heading, and each card reads the 20px fact as louder than its 18px title (WCAG 1.3.1, F2; EN 301 549 applies it to email). | `backend/lambdas/news/app.py:181`, `:200`, `:225` | Accessibility |

## Minor Issues

| # | Issue | File:Line | Category |
|---|-------|-----------|----------|
| M-1 | The email's language is only on `<html lang="en">`, which Gmail strips with the head and body: a reader whose default voice is not English hears it in the wrong voice (WCAG 3.1.1). Repeat it on the wrapper table, as `en-GB`. | `backend/lambdas/news/app.py:258` | Accessibility |
| M-2 | If `ConfirmUrlBase` is ever empty (OPERATIONS s3.9 step 6's documented rollback; the pattern allows it), the news sender has no request host to fall back on and sends the whole list a RELATIVE unsubscribe link, in the HTML, the text and `List-Unsubscribe`: no click and no one-click works (privacy s2a, PECR). Live value today `https://skyscore.co.uk`. | `backend/lambdas/news/app.py:52`, `:165-166`; `backend/template.yaml:1420-1424` | Security |
| M-3 | A second confirmed membership at the same inbox (`alice+news@` beside `alice@`) is never deleted when the first unsubscribes: the sender skips it every month (the inbox is listed) but keeps the row and its token, against s2a's "we then delete it"; if support later takes the address off the do-not-email list, news restarts to `alice+news@` with no new sign-up. Reproduced offline with the repo's `FakeDdb`. | `backend/lambdas/signup/app.py:1551-1561`; `backend/lambdas/news/app.py:355-358` | Security |
| M-4 | The `sent#<issue>#<sha256(address)[:32]>` rows are pseudonymised personal data (an unsalted hash anyone holding the address can match), kept about six weeks and through an unsubscribe; privacy s2a says the address, join time and consent words "and nothing else". One clause in s2a (legal wording: Bill's). | `backend/lambdas/news/app.py:99-111`, `:366-369`; `privacy.html:304`, `:313-314` | Security |
| M-5 | `scripts/convert_defra_air_gis.py` hardening for GOV.UK downloads: no size cap before `z.read()` (a zip bomb would exhaust memory); `values[k] <= 0` lets `nan`/`inf` through as readings (`inf` passes `build_borough_bands`' `v >= 0` and would make a borough mean infinite): use `math.isfinite(v) and v > 0`; redirects are not re-checked against the GOV.UK host (plausible, low). | `scripts/convert_defra_air_gis.py:95-97`, `:107-111`, `:115` | Security |
| M-6 | Two public surfaces still name PCM for the 2025 data: the OpenAPI spec at /score-demo/ ("(PCM)" on both air fields; the monitor period "the year DEFRA's PCM model above is calibrated on") and `area_summary.mjs`, which reads the year from the API but TYPES the model, so its next handout credits "(PCM), 2025". README too (docs only). | `score-demo/openapi.yaml:345`, `:1557`, `:1562`, `:1659`; `scripts/area_summary.mjs:333`; `README.md:265` | Code |
| M-7 | A failed postcodes.io call on the FORWARD lookup (timeout, 429/5xx, bad JSON) still answers 404 "Postcode not recognised" and now logs `postcode-unknown`, filing an outage under the caller's mistake; the reverse lookup got `PostcodeLookupFailed` (503/502) on 7 Nov. Narrow while the NSPL table answers. | `backend/lambdas/score/app.py:10115-10126`, `:11497-11499` | Code |

**Latent, recorded:** do-not-email rows written before 27 Nov's fix hold only the exact address, so a pre-fix
`suppress#a+x@gmail.com` does not stop `a@gmail.com` (only Bill's test addresses existed then). A link added later to
/api/'s 404 fold would inherit `section.sample a { color: #fff }`, 1.04:1 on the paper card, which `tests/test_why_404.py`
cannot see.

## Live checks

Run by the session after both preflights, on the live site (GoatCounter off through `skipgc`), Playwright + axe-core 4.11.1
with the repo's tags (WCAG 2.0, 2.1, 2.2 AA and best practice), every `<details>` opened first (axe skips a closed one's
content, so /api/'s six 404 rows had never been scanned):

| Page | Sizes | Themes | axe | Other |
|---|---|---|---|---|
| `/api/`, every fold open | 1366x768, 390x844, 320x640 | light, dark | 0 violations of any kind | 1.4.12 spacing at 320: nothing past the edge; forced colours light and dark: the 404 fold's summary takes the system colour, 6 rows |
| `/planes-overhead/tw4/` | 1366x768, 390x844, 320x640 | light, dark | 0 violations of any kind | 1.4.12 at 320: nothing past the edge; forced colours: the news link keeps the system link colour and its underline |
| `/#news`, followed from the TW4 page's link | 390x844, 1366x768 | light | - | the strip's top at 0 once the page settles (in view at both); `#news-email` enabled |

Not run here: a screen reader on the Bay Area card's focus move (the frontend reviewer's plausible race between the h2's focus
and `#lead-said`; NVDA needed), the street report PDF in a tag-aware reader, and the email in real mail apps (Bill's preview:
Gmail and Outlook, dark mode, and Outlook desktop's width, which ignores `max-width`).

## Summary

- Critical: 0
- Important: 3 (I-1 and I-3 blocked the first news send: fixed and live; I-2 the keyed API's terminated postcodes: fixed)
- Minor: 7 (all fixed: M-1 and M-2 with the email; M-3, M-5, M-6, M-7 in `2205c41d`; M-4 on Bill's wording)

## Status

- I-1, I-3, M-1, M-2: FIXED 4 Dec `ae166a2f` (each test proven red on the old code first; old and new email pixel-identical
  in Chromium at 600 and 390), LIVE 4 Dec through a reviewed changeset (NewsFunction code only; live app.py and the
  December issue == the commit). The December issue was committed approved the same day (`af9d0bc9`). Bill previews, then sends.
- The app's 30 Dependabot alerts (all `mobile/`): 21 cleared on branch `mobile-deps-2026-12` (`3133e046`, pushed, NOT merged
  until iOS 1.0.22 is built from master), plus tar 7.5.24 for the one tar advisory fixed within 7.x; the 8 that need tar 8 are
  Bill's "tolerable risk" dismissal (no Capacitor CLI accepts tar 8; it only unpacks its own templates).
- I-2, M-3, M-5, M-6, M-7: FIXED 4 Dec on Bill's "do 1" (each new test proven red on the old code first). I-2: a terminated
  postcode gets no postcode-level road or air readings, `coverage.notices` says why, the score unchanged (reported, never
  scored). M-7: `_fetch_postcode()` raises `PostcodeLookupFailed` like the reverse lookup; the score route answers 503/502,
  the badge says "Unavailable", a real miss keeps its documented 404. M-3: an unsubscribe deletes every member and token
  at the INBOX (`_forget_inbox`). M-5: streamed, capped downloads, the landing host re-checked, the DBF's declared size
  capped, `nan`/`inf` refused (`tests/test_convert_defra_air_gis.py`, the script's first test). M-6: the spec names no
  model (`airQualitySource` does); `area_summary.mjs` reads the model from the API's source line.
  A code review of the batch (medium) added: `Retry-After: 10` on the score route's 503 and a one-minute cache on an
  outage badge; a reset connection, a body cut short or one that is not UTF-8 is a 503/502 on BOTH lookups (it was a 500,
  pre-existing); the converter refuses a non-finite cell centre by name and a listing page that redirected off GOV.UK;
  the spec says what a batch item's 503/502 means. Kept, and written into `_forget_inbox`'s docstring: the inbox-wide
  delete over-matches as suppress_keys() does (two people on a literal-`+` server).
- I-2, M-3, M-5, M-6, M-7 LIVE 4 Dec `2205c41d` (reviewed changeset: Score + Signup code only; live == commit; I-2
  checked on the live API, BR1 1HB against BR1 1AA).
- M-4: FIXED 4 Dec on Bill's pick A (claude.ai/artifact/F8XX43GY6q8x9ghXxAeWEM): privacy s2a `#news-send-notes` names
  the notes, the hash, that they are personal data, and their deletion within about two weeks of the month's end, even
  after an unsubscribe; dated on /changes. `test_the_send_notes_keep_the_privacy_policys_promise` holds `sent_expires()`
  to 8 days past the month (red at 20) and the clause's words.
- The 8 tar-8 Dependabot alerts: DISMISSED 4 Dec as tolerable risk (Bill's "dismiss them"), with the reason as the note;
  the 22 still open all close when `mobile-deps-2026-12` merges.
