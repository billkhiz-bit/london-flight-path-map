# Audit Report — Underflight

**Date:** 2026-12-17 · **Code:** master `4ee9282e` (live; the docs commit changed no served file) · **Previous:** `AUDIT_REPORT_2026-12-11.md`

Three read-only reviewers in parallel (code review, security, frontend design and accessibility), each told to skip what
the 23 Nov, 27 Nov, 4 Dec and 11 Dec audits found, fixed or accepted, and to read CLAUDE.md first. No preflight was
running, so they served the repo locally the way the tests do (postcodes.io and the example stubbed, every other
off-site request aborted, no keyed API call) and measured in Chromium; the security reviewer also read the live headers
with a few GETs. The session re-ran every finding below (the reviewers' scripts, its own probes, or the code read at the
cited line) before writing it here.

**Scope:** the 8 commits since `70fed76f` (11 Dec), 34 files outside the generated pages: phone layout D (`1e75907c`),
the app's own fonts and the bundle gate (`9bdab5c4`), the stored-PDF dated-link gate (`d78dab13`), the October HPI roll
that moved the quarter key (`2a7d6e59`), the store text and docs. Plus the three items the 11 Dec report left unchecked.
`npm audit --omit=dev`: 0 (root and mobile/).

## Critical Issues

None.

## Important Issues

| # | Issue | File:Line | Category |
|---|-------|-----------|----------|
| I-1 | **FIXED 17 Dec (Bill's pick: reword, live through a reviewed changeset before his iOS build; the Lambda is not in the app).** The reason now says only what is held, "No 2026-Q3 figures are held for Greater Manchester, so there is nothing to compare against.", and the growth line "No previous vintage is held for this city"; `backend/tests/test_score.py` `test_every_city_that_declines_says_only_what_is_held` asks every city and refuses a reason that says when a city joined ("entered", "exist", "joined", "added", "after"): red on the old Lambda for every declining UK city, green on the fix. README's table says the same. Found as: **`?compare=previous` gives 12 UK cities a false reason since the quarter key moved.** With `PREVIOUS_VINTAGE = '2026-Q3'` (the 16 Dec roll), every UK city but London declines with "Greater Manchester entered the dataset after 2026-Q3, so no prior vintage exists": false, as Manchester entered on 9 Aug, eight more on 10-11 Aug and Norwich on 27 Sep, all inside Q3, and September's HPI was rolled into all of them on 18 Nov. Before the roll (previous = Q2) the sentence was true; the roll made it false and nothing tests it. The growth provenance line (`_growth_breakdown_line`, "No previous vintage exists for this city") says the same in every `/v1/score` response for those cities. Only the Bay Area's decline is still true (it entered 16 Oct); London and New York compare. Re-checked: `previous_dataset()` returns None for every city without `hasHistory` (only London and New York set it), and the sentence is built from `PREVIOUS_VINTAGE` alone. Not on `/v1/regions`, as first reported (the live route carries neither sentence). Fix: say what is true ("only London's prices are held per quarter, so no previous figures are held for X"), or build a previous table per sterling city with `--write-previous` and `check_quarter`; either way a test that each city's reason holds against its date of entry. | `backend/lambdas/score/app.py:11648`, `:7612`, `:595` (`previous_dataset`), `CITIES` `hasHistory` | Code |
| I-2 | **Layout D: after reading down and closing an answer, the next answer opens folded and part-way down, its pin hidden under the card.** The close hides `#tab-analysis` (`display: none`), which keeps its scroll offset, and neither resets `scrollTop` nor removes `.strip-folded`; when the next answer shows, the old offset comes back and the scroll listener folds the strip again. Re-run at 390x844: read SW11 1AA down 300 px, press x, tap Kingston: `folded: true, scrollTop: 300, strip: null`, Kingston's centre at y 206 under the card (top 57); searching E14 5AB in place of the tap: `scrollTop: 293`, pin at y 147 under the card. `flyToSearchResult()`'s comment says "A new answer opens at its top". The stale offset predates D (master before D reopens at 300 too); D turns it into "no strip, pin hidden". A new search without closing, a Rankings row and a turn sideways and back are all fine. Fix: on every new (non-redraw) answer and in the close handler, `scrollTop = 0` and remove `strip-folded`; a step in `tests/phone-layout-d.mjs` (read down, close, search again: card at its top, strip open, pin in the strip), red on master. | `index.html:19435` (close), `:19472` (scroll listener), `:14547` (`flyToSearchResult`) | Code |

## Minor Issues

| # | Issue | File:Line | Category |
|---|-------|-----------|----------|
| M-1 | **Data landing late closes the whole map under the visitor and drops focus to `<body>`.** The `MutationObserver` on `#sidebar-content` removes `map-open` on every change of its children, redraws included, and bypasses `setMapOpen()` (no focus hand-off, no inert sync). Re-run: SW11 1AA, tap the strip (whole map open, focus on "Back to the answer"), then let `/data/borough-extra.json` land: `mapOpen: false`, focus `BODY`. Against "A late answer never moves the visitor" and M-3 of 19 Nov. Same path when the outlines land and for San Francisco's neighbourhood file. Fix: close the whole map only when the SUBJECT changes (the key `redrawForViewport()` builds), through `setMapOpen(false)`. | `index.html:19489-19490`, `:14817`, `:18420` | Code |
| M-2 | **One Escape closes the Layers popover and the whole map.** The whole map's Escape listener runs in the capture phase, before Layers' own, and checks `defaultPrevented` but not whether Layers is open (the result-close listener does). Re-run at 390x844: answer, whole map, Layers open, one Escape: `mapOpen: false, layers: 'false'`. Against M-14's "one key, one effect". Fix: return while `#layers-trigger[aria-expanded="true"]`; the state joins `tests/phone-layout-d.mjs`. | `index.html:19504` | Code |
| M-3 | **The stored-PDF gate passes on a PDF that still prints the link if the registry entry escapes a character.** `dated_links()` reads `HAVE_YOUR_SAY` by regex and keeps the JS source text, so `'Heathrow\'s ...'` or `'Heathrow\u2019s ...'` is compared with its backslash, which no PDF prints. Re-run on the real Kew sample as 23 Dec: today's double-quoted entry reds; both escaped forms return `[]` (green), the `until:` count guard still passing. Latent (today's entry is double-quoted) but our own rule asks for `\u` escapes in test text. Fix: read the holder (`node` importing `HAVE_YOUR_SAY`, printing JSON), not its source; a parser test with `\'` and `\u2019`. | `tests/test_stored_pdf_dated_links.py:37-40` | Code |
| M-4 | **The HPI roll's checks cannot fail on a non-finite figure, and `--write-previous` would write one into the Lambda.** `load_hpi()` takes `float()` of the cell, which accepts "NaN" and "inf"; `check_quarter` and `check()` compare `abs(have - row) > tol`, which is False for NaN, so an all-NaN month reports "agrees". `write_previous` would write `'avgPrice': nan` into `LONDON_PREVIOUS_PT`, and the Lambda would not import. Re-checked: `abs(float('NaN') - 683911) > 500` is False. Caught downstream today (the backend tests import the Lambda, so preflight goes red before a deploy), hence Minor. `fetch()` also caches any 200 body unchecked (pre-existing). Fix: refuse a non-finite value in `load_hpi`; check the body (BOM + `Date,`, a size cap) before caching, written to a temporary file and renamed once it parses; comparisons as `not (abs(a - b) <= tol)`. Same rule as 4 Dec's M-5 for `convert_defra_air_gis.py`. | `scripts/build_hpi_prices.py:303-332`, `:588-589`, `:652`, `:690-692` | Security |
| M-5 | **The layout-D test's server serves files outside the repo, to any Host, on a fixed port.** `join(ROOT, decodeURIComponent(path))` with no containment check: `join(ROOT, '/..%2Fother%2Fx.md')` leaves ROOT (re-checked), and the reviewer read `backend/samconfig.toml` (the EPC token; its size only, never its body) through it with a foreign `Host` header. Only while the test runs, and current Chrome's local-network prompt blunts a rebinding page, so defence in depth. Ten older test servers refuse with a 403; this one copied the unguarded pattern, as have most of the other test servers. Fix: one shared helper (resolve under ROOT, refuse `backend/`, `.env*`, `*.toml`, answer 403 unless `Host` is `127.0.0.1:<port>`), and a test holding every `createServer` in `tests/` to it. | `tests/phone-layout-d.mjs:46-49` | Security |
| M-6 | **Closing an answer with x or Escape drops focus to `<body>`** (WCAG 2.4.3; the first open item of 11 Dec, CONFIRMED). Re-run: Enter on a focused `#result-close` or Escape from a findings row at 390x844, 320x568 and 844x390: `activeElement` BODY, the next Tab "Privacy". Postcode card, borough card and NOT FOUND all close through it; desktop shows no x. Fix: 11 Dec's M-8 rule, a close pressed from the keyboard focuses `#search-input` after `showEmptyState()`, a tap moves nothing. Same handler as I-2. | `index.html:19435` | Frontend |
| M-7 | **"Back to the answer"'s focus ring is under 3:1, and the strip's partly** (WCAG 1.4.11 as `tests/test_focus_ring_contrast.py` applies it). The ring sits 2 px outside the pill, inside its own shadow, over Heathrow's orange routes. Re-run at 390: 298 ring samples, both sides under 3:1 at 94% (median outside 2.52, minimum 1.02); the reviewer had 86% at 320 and 91% at 430. The strip's inset ring: 13% under 3:1 where it crosses the routes. In a light contrast theme the button has no edge: a white pill on the light map. Fix: the ring inside the dark pill (`outline-offset: -4px`, as `#result-close`, measured 3.54:1 or more); a white inner halo on the strip, as the front page's M-9; `border: 2px solid transparent` for the theme's edge. | `index.html:5578`, `:5638-5641` | Frontend |
| M-8 | **With WCAG text spacing at 320, a findings row's name runs into its verdict** (1.4.12). D's row is `minmax(0, 1fr) auto`, so the name track shrinks to 51 px: "Schools" (x 51-120) overlaps "Above average" (x 114-249), read as one word. Re-run: name track 51.4 px, verdict 134.6 px. None without spacing. Fix: `minmax(min-content, 1fr) auto` (the verdict already wraps). | `index.html:5679` | Frontend |
| M-9 | **With text spacing at 320, the score breakdown's values run off the card** (1.4.12; PRE-EXISTING, also on the pre-D page). `.score-row-value { flex-shrink: 0 }` holds inside the answer card: "not counted for this profile" ends at x 337 and "7.8 out of 10 · counts for 27%" at 348, past the 320 edge, cut (the page does not scroll sideways). Re-run: 337 against a card edge of 320. Fix: `.answer-card .score-row-value { flex-shrink: 1; min-width: 0 }`, or let `.ac-cap` wrap. | `index.html:1452`, `:2609` | Frontend |
| M-10 | **The city picker cuts long names** (design; the full name is in its accessible name and its menu, so no WCAG failure). `max-width: 42vw` with an ellipsis. Measured by the session: at 390, San Francisco Bay Area (131 of 171 px) and Greater Manchester (131/145); at 320, 7 of 12 (New York City, West Midlands, West Yorkshire, South Yorkshire, Tyne and Wear, Greater Manchester, the Bay Area). Fix: a short label in the registry (`CITY_DATA`), or let the picker take the room the search can spare. | `index.html:5427`, `:5437` (`#city-pick-name`) | Frontend |
| M-11 | **The map's flight ignores reduced motion** (WCAG 2.3.3, AAA; and the page's own F-UX-11 rule, `index.html:411`). `flyToSearchResult()` and `showSubjectOnMap()` run `.duration(450)` whatever the setting; D adds a second flight into the strip. Re-run with `prefers-reduced-motion: reduce`: the zoom moves 1 to 2 over ~0.7 s, 34 distinct transforms. The strip's fold itself does honour it. Fix: `duration(0)` when reduced motion matches. | `index.html:14562`, `:14593` | Frontend |
| M-12 | **Turning the phone with the city menu open loses focus and leaves the menu open** (2.4.3, an edge case). Re-run: menu opened by keyboard at 390x844, resized to 844x390: focus BODY, `aria-expanded` still true; back upright, the menu shows with no focus in it. Fix: close it (focus to the picker) on a change of `(max-width: 539px)`. | `index.html:16775` (`setCityMenu`) | Frontend |
| M-13 | **A phone deep link to the front page shifts the layout by 0.245 with no input** (layout stability; PRE-EXISTING, found while checking the third open item). With `/?postcode=SW11 1AA` the answer opens above the hero map and pushes it from y 624 to ~1861: one shift of 0.2446 (re-run), where a plain visit has none and CLAUDE.md holds the front page under 0.02. Fix: keep the answer's room from the first frame when the address carries a postcode, as the skeleton does for the example. | `home/index.html`, `js/home-engine.mjs` (deep-link path) | Frontend |

**Not reproduced:** the 11 Dec open item "a deep-link visitor may see 'One street, taken apart' grow past its kept
118 px": its height held from 0.3 s to 7 s at 390x844 (751 px), 1366x768 (910) and 320x640 (946), before and after the
answer and after scrolling to it.

**Not yet checked (raised, unconfirmed):** `ul.apart-labels` (`home/index.html:1152`) has `list-style: none` and no
`role="list"`; Chromium still exposes a list of 5, but WebKit drops list semantics in that case, which is why the page adds
the role to `.ap-days` and `.way-chips`. Needs VoiceOver to confirm; adding `role="list"` costs nothing.

## Checked and found sound

- **The quarter move:** `check_quarter` is green on the real file and red on each mutant (previous table set to October's
  figures: 33 failures; September's table copied from before `--write`; no CPIH entry for 2026-Q3; `PREVIOUS_VINTAGE` left
  at Q2). `write_previous` rewrites only its span and keeps LF. The score Lambda's 343 changed lines are data and
  constants: no new parameter, branch, header or CORS change; `CPIH_12M_PCT` holds both keys in use. Live
  `/v1/changes`: 2026-Q4 / 2026-Q3, 33 boroughs.
- **The stored-PDF gate** reds on the real sample as 23 Dec (pypdf's "22 Decem ber" included) and skips when pypdf is
  absent; CI pins it.
- **The app bundle:** built into a new folder with `COPY_WEB_OUT`: 69 files, every one tracked (no `data/planes/`, NSPL,
  `.env`, source maps or tests); a second run into an existing folder refuses. Booted at 390x844 through all 15 cities
  and every layer: the only 404 is `/data/planes-layer/index.json`, deliberate (1.0.22 ships without planes).
- **Layout D's picker:** a button named "City: London" with `aria-expanded` and `aria-controls`; Enter or Space opens
  it on the current city, Escape and a choice return focus to it, Tab out or a tap outside closes it; it opens on
  Rankings and Saved; a choice goes through `switchCity()`. Every listener is bound once.
- **WCAG at 320, 360, 390 and 430:** no Tab stop fully hidden under the sticky bar or the strip (2.4.11; worst 35 of 49
  sample points visible); every D control at least 44 px and hit at its centre (2.5.8); no sideways scroll with or
  without text spacing; all text 4.5:1 or more; forced colours (light and dark) hold for the picker, its menu, the strip
  icon and the rows; the panel heading read but off screen; "Results loaded for TW9 3PZ." announced once.
- **Sideways and desktop unchanged:** the pre-D and D pages measured box for box at 568x320, 844x390, 600x960 and
  1366x768, empty and with an answer: identical, none of D's controls shown.
- **Security:** no new `innerHTML`, inline handler, `eval`, storage or URL-parameter read in D (`renderCityMenu()` builds
  with `createElement`/`textContent` from `CITY_DATA`); the live `/map/` is byte-identical to the repo's `index.html`;
  nothing credential-shaped in the added lines; live headers on /, /map/, /api/ and skyscore.co.uk's 301 carry HSTS,
  `X-Frame-Options: DENY`, nosniff, the referrer policy and `geolocation=(self)`, as the repo expects.

## Summary

- Critical: 0
- Important: 2 (I-1 code, the API; I-2 code, layout D)
- Minor: 13 (3 code, 2 security, 8 frontend; M-9 and M-13 pre-existing)
