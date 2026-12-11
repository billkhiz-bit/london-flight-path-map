# Audit Report — Underflight

**Date:** 2026-12-11 · **Code:** master `2b1c646a` (live) plus the film label (`kew-label`, merged as `d83be701` the same day) · **Previous:** `AUDIT_REPORT_2026-12-04.md`

Three read-only reviewers in parallel (code review, security, frontend design and accessibility), each told to skip what
the 23 Nov, 27 Nov and 4 Dec audits found, fixed or accepted, and to read CLAUDE.md and the must-not-undo list first. They
ran while a full preflight held the clone, so they read code and reproduced offline (the security reviewer also probed the
live forwarding function with curl); the session re-checked every finding below against the code or the live site before
writing it here.

**Scope:** the 13 merges since `5327375e` (4 to 10 Dec): the NSPL hold for the planes roll, the website's "Score where I
am", the outline credits, `remove_lost_readings.py --old-nspl`, the landscape fixes, the rename to Underflight (the switch,
the strip and `alternateName`, the dated tests, `brand_switch.py --emails-only`, the forwarding function), the sideways-phone
answer and November's Breathe London roll, and the front page's "One street, taken apart" and "Beyond one street" tiles.
`npm audit --omit=dev`: 0 (root and mobile/).

## Critical Issues

None.

## Important Issues

None.

## Minor Issues

| # | Issue | File:Line | Category |
|---|-------|-----------|----------|
| M-1 | **FIXED (`dec11-batch`).** The rename's guard test (`EachEndDateBitesTests`) required every dated test to fail the day after its last day, which holds only while every piece is still up: removing the strip on 10 Mar 2027, as its own test asks, turned the guard red ("did not fail the day after 2027-03-09"), and the quickest way back to green was to put the strip back. Same on 8 Jun 2027 for `alternateName` and the forwarding. Each case now skips once its piece has come down; proven on the strip's removal and on the new download copies. | `tests/test_rename_transition.py` | Code |
| M-2 | **FIXED (`audit-followup-2026-12-11`).** Each place now says "Underflight score": the 152 area pages and /area/'s heading line and 15 table captions (rebuilt), /open-data/'s column note, the front page's five, the map's badge embed code (`alt`: an embedded `<img>` is announced by it, not by the SVG's own name), the API spec's four (`score-demo/openapi.yaml`, which also said "livability"), the email and the badge's spoken name in their Lambdas. `tests/test_public_wording.py` `test_the_score_is_named_with_its_noun` refuses the brand before "of 10", "out of 10", "/ 10", ", 0-10", "first", "lookup" or "for" (a figure or place in a script reads as a hole, so neither is needed), after "the/each/its/<name>'s" before "and/of/,", and "Headline Underflight"; the company's own "derived by Underflight for" and two terms sentences are allowed by reason. The gate now also reads the API spec (`published_specs()`; every other rule passes on it). On master's copies it catches each: the front page's 5, the embed code, /area/'s 16, every area page, /open-data/'s note and the spec's 4; two backend tests hold the email and the badge. Found by the code review after the first fix had missed the last 22. Found as: The brand stands where the score is meant, against CLAUDE.md's rule ("Underflight score", never "its Underflight"): the score-alert email says "an email when the Underflight for SW1A 1AA changes"; every area page "7.2 Underflight out of 10"; the front page's map tooltip and council chip "Underflight 7.1 of 10", Find areas' "Highest Underflight first."; the badge's aria-label. Mechanical swaps of "Sky Score" on 9 Dec; other surfaces were fixed by hand ("Its Underflight score"). Two tests assert the current words and move with the fix. | `backend/lambdas/signup/app.py:1205`; `scripts/build_area_pages.py:699`; `js/home-engine.mjs:853`, `:1127`, `:1139`, `:1969`, `:2145`; `backend/lambdas/score/app.py` (badge); `tests/area-pages.mjs:174`; `tests/test_area_pages_us_scales.py:40` | Code |
| M-3 | **FIXED (`dec11-batch`).** The Safari-before-16.4 lookbehind gate said "every module the page loads" but followed only relative `from './x.mjs'` imports: `home-engine.mjs` imports `place-box`, `find-words`, `news-signup` and `planes` by absolute `/js/` paths, and the page loads `count.mjs` itself, so four modules were never read. It now starts from every module script on the page and follows both forms; a lookbehind planted in each of the four was caught. | `tests/home-sections.mjs` | Code |
| M-4 | **FIXED (`dec11-batch`).** A second FULL `brand_switch.py --name Underflight --domain underflight.app --write` was refused only when the new name equalled the OLD one: it would have made the strip read "Underflight is now Underflight", set `alternateName` to "Underflight", put `underflight.app` into `FORWARD_HOSTS` (a 301 of the canonical host to itself) and rewritten `test_rename_transition.py` to agree. `already_switched()` now refuses it while the canonical host is already `--domain` or the strip is on the front page; `--emails-only` is unaffected. | `scripts/brand_switch.py` | Code |
| M-5 | **FIXED (`dec11-batch`).** ROADMAP still gave a reason for the rename, which CLAUDE.md says the public repo never does; `247f15bb` trimmed the others but missed this one. Reworded to say only that the channel waited for the new name. Older passages stay readable in git history; rewriting history would need a force-push: not recommended, Bill's call. | `ROADMAP.md:3618` | Security |
| M-6 | **FIXED (`dec11-batch`).** `/.well-known/security.txt` is served unforwarded on skyscore.co.uk, www.underflight.app, .co.uk and .io (by design), but every copy said `Canonical: https://underflight.app/.well-known/security.txt`; RFC 9116 s2.5.2 says a file fetched from a URI not in Canonical should not be trusted. It now lists all eight names it is served on, the canonical host first, held equal to the forwarding function's host list by `tests/test_cloudfront_function.py`. | `.well-known/security.txt` | Security |
| M-7 | **FIXED (`dec11-batch`, Bill's call 11 Dec).** A personal email address sat in 7 tracked, public documents (10 lines) from May; `EMAIL_SETUP.md` also documented that the business addresses forward to it. Each line now says "the personal inbox"; `tests/test_no_personal_address.py` refuses it back, matching by a hash so the test does not publish the address and naming only file and line when it fails. Git history keeps the old lines (a rewrite needs a force-push: not done). | `AVIATIONSTACK_SPIKE.md`; `AWS_BILLING_ALARM_SETUP.md`; `EMAIL_SETUP.md`; `HANDOFF_2026_07_23_trust_fix_bundle.md`; `OPENSKY_LICENSING_EMAIL.md`; `OUTREACH_DRAFTS.md` | Security |
| M-8 | **FIXED (`audit-followup-2026-12-11`).** After a search started from the button by the KEYBOARD (`:focus-visible` read at the press), a focus lost to the hidden button goes to `#search-input` once the search has drawn; a tap moves nothing (focusing a text box after a tap can bring a phone's keyboard up over the answer). `tests/sideways-answer.mjs` reaches both at 568x320 with a real answer: red on master (`BODY`), green here. Found as: "Score where I am" drops keyboard focus in the sideways layout: the answer opens beside the map, the sideways rule hides `#locate-me` (`visibility: hidden`) while it holds focus, and the handler moves focus nowhere. Checked live at 780x439 (a 1366x768 screen at 175%), with a UK position: TW9 3QB's answer opened beside the map, `document.activeElement` was `<body>`, the next Tab went to Legend. WCAG 2.4.3. Fix: after a search started from the button, focus `#search-input` (it holds the postcode and is shown in both layouts). | `index.html` (`setupLocateMe()`) | Frontend |
| M-9 | **FIXED (`audit-followup-2026-12-11`).** The focused figure stands on white, inside and out (a white fill and halo; `--focus` kept), and the open card's details start 8 px below its figure, not 2: measured on the RENDERED page, the first run also found the open card's orange bar inside the ring at 1366 (1.48:1). `tests/one-postcode.mjs` "A focus ring that can be seen" focuses each figure at 1366, 844 and 390 and reads the colours either side of its ring: red on master at all three (lowest 2.07), every side 3:1 or more here. Found as: On the front page's "One street, taken apart", the focus ring on the "NO2 in the air" figure (`outline-offset: -3px` below 1,060 px of card) falls half on the model's pale shadow: 52% of its pixels under 3:1 at a 390 phone (lowest 2.06), 25% at full width (lowest 2.34); "road noise" 20% at 390. Measured on `still.webp`, the frame the film stops on, by the reviewer's geometric model of where the ring falls, which the session re-ran (same figures); not yet on a rendered screenshot. WCAG 1.4.11 as `tests/test_focus_ring_contrast.py` applies it. Fix: keep `--focus`, add a white inset halo on `.ap-key:focus-visible`. | `home/index.html` (`.ap-key`) | Frontend |
| M-10 | **FIXED (`audit-followup-2026-12-11`, Bill's pick A of claude.ai/artifact/JCeGxhUVP4uKuxAT5vDnmU).** "Score where I am" everywhere: the button's `aria-label` and `title` now say the name the messages, privacy s2b, the iOS permission text and the review notes already used ("using GPS" went: the website's button asks the browser, which may not use GPS). `tests/native-locate-me.mjs` finds the button by that accessible name, read off the message's own words, and holds the tooltip to it: red on master (no button by that name), green here. Found as: The location messages name a control by words it never shows or says: "Score where I am works in the UK..." while the button shows only "◎", is named "Score my current location using GPS" and titled "Score my current location". A speech-input user saying "click Score where I am" misses it. One name everywhere. | `index.html` (`LOCATE_SAID`, `#locate-me`) | Frontend |
| M-11 | **FIXED (`dec11-batch`).** A code comment said the opposite of what the live site does: "on the live site a postcode card never inerts them" (the map's controls). Measured live at 390x844 and 853x700, after a typed search, a deep link, and a deep link with `borough-extra.json` held 7 s and the service worker blocked: Legend, "Score where I am" and Layers are `inert` and hidden under the postcode card every time. The comment now says so. The reviewer's Important finding (those controls stay in the tab order, WCAG 2.4.11) was built on the old comment and is **not reproduced**. | `index.html` (`syncMapInert()`) | Frontend |

**Not reproduced:** the frontend reviewer's one Important finding (map controls focusable under a postcode card on a phone
layout), for the reasons in M-11.

**Not yet checked (raised, unconfirmed):** focus after closing an answer with × or Escape may fall to `<body>` (the × hides
itself once the panel is empty; pre-existing); `ul.apart-labels` has `list-style: none` and no `role="list"`, which VoiceOver
may not call a list (the page adds the role elsewhere for this); a deep-link visitor may see "One street, taken apart" grow
past its kept 118 px when the answer lands. A screen-reader pass over `#walkthrough` was suggested and not run.

## For the 7 June 2027 checklist (recorded, not defects today)

- The old domain is still trusted where nothing forwards it: `index.html`'s CSP `img-src` (`https://skyscore.co.uk`,
  `https://api.skyscore.co.uk`), the signup Lambda's `ALLOWED_ORIGINS`, `mcp-server/sky_score_mcp.py`'s `KEY_HOSTS` (sends a
  key to `api.skyscore.co.uk`), and token links already emailed at `skyscore.co.uk/v1/signup/*`. Harmless while Cubitt33
  holds the domain; a takeover surface if it ever lapses. Keep the domain registered while a sent token link can be used.
- Detaching skyscore.co.uk on 8 Jun 2027 (what the forwarding test asks) also stops `/badge` embeds made on the old host
  between 17 Sep and 9 Dec and pre-rename `/v1/signup/*` links: a product decision nothing records.
- The open-data downloads' old names (`sky-score-boroughs.csv`, `sky-score-planes-overhead.zip`) are uploaded as copies
  until then; `OldDownloadNamesTests` reds the day after while the copies or the page's sentence remain.
- `scripts/load_nspl.py:1353` prints a check command for `https://api.underflight.app`, which does not resolve (pre-existing;
  CLAUDE.md says to check against the execute-api URL).

**Fixed since this list was drawn up:** the signup reply returned `"usagePlan": "SkyScoreFreeTier"` (the AWS plan's
internal name) to API callers; it now says `"free"` (Bill's call, 11 Dec; backend deploy). The AWS plans keep their names.

## Checked and clean

- The forwarding function, live: one 301 per forwarded name with path and query kept; `//evil.example/x` stays a path; CRLF
  in a query stays encoded; Host normalised (case, `:443`, trailing dot), a foreign Host gets CloudFront's 403; dot-segment
  and encoded-slash paths past the `/.well-known/` exception are 404s; `/badge` and `/v1/signup/*` are not forwarded, by
  design; the 301s carry HSTS and `X-Frame-Options: DENY`.
- Confirm and unsubscribe links: `confirm_url_base()` takes `CONFIRM_URL_BASE`, else API Gateway's own domain name, never a
  request header; the news sender refuses a base that is not a full https:// site.
- The website's location button: only a press reads the position, which goes only to postcodes.io (as privacy s2b says);
  nothing reaches the URL, storage or `count.mjs`; `Permissions-Policy: geolocation=(self)` live.
- The film: same-origin URL from the page's own `data-film`, a non-200 throws, the blob is typed `video/mp4` and fed only to
  `<video>`; the only CSP change is `media-src 'self' blob:`; no new inline script, HTML sink or third-party host.
- `template.yaml` and the Lambdas: comments, descriptions and defaults only; no new route, IAM or CORS widening.
- `setupLocateMe()`'s endings; the sideways layout's `outlinesComing`/`citySeq` race; `syncMapInert()` and its give-back-only
  observer; `fitExample()`, `apartLabels()`, the film's fetch-whole and play-once paths; `remove_lost_readings.py --old-nspl`
  and `nspl_delta.pairs()`; the December issue's links through `load_issue()`.

## Summary

- Critical: 0
- Important: 0 (one raised, not reproduced)
- Minor: 11 (7 fixed on `dec11-batch`: M-1, M-3, M-4, M-5, M-6, M-7, M-11; 4 on `audit-followup-2026-12-11`: M-2, M-8, M-9, M-10; none open). All LIVE: `3ad663f8` 16:30 and `70fed76f` ~21:00 on 11 Dec, drift PASS after each.
