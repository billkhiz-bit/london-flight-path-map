# Audit Report — Underflight

**Date:** 2026-12-26 · **Code:** master `9498efd2`, plus the uncommitted `mobile/simulator/check.sh` · **Previous:** `AUDIT_REPORT_2026-12-17.md`

Three read-only reviewers in parallel (code, security and privacy, frontend and accessibility), each told to skip what
earlier audits found, fixed or accepted, and to read CLAUDE.md first. READING ONLY, on Bill's word: no browser, no
preflight, no whole suite (the PC was in use). The session then checked every finding below itself: its own offline
probes of the score Lambda, a local server, or the code read at the cited line. What still needs a browser is listed.

**Scope:** the 26 commits since `4ee9282e` (the code the last audit read), 94 files outside the generated pages. The 17
December audit's own fixes (`ff27c86c`) are in it, unaudited until now.
`npm audit --omit=dev`: 0 (root and mobile/). Drift: one surface, `/map/`, which lacks only the app's link listener.

## Critical Issues

None.

## Important Issues

| # | Issue | File:Line | Category |
|---|-------|-----------|----------|
| I-1 | **`?compare=previous` gives six councils a wrong reason (investor profile). LIVE.** The caveat "X did not get worse in absolute terms ... It fell because other boroughs are now rising faster" is added whenever the city rank drops and real growth is above zero; it never asks whether the score fell or why. Re-run over all 97 UK councils and 8 profiles: Wirral reads "Score rose 0.2 points" and then "It fell"; Kirklees (growth 8.9 to 6.0), Liverpool, St Helens, Sunderland and Stockport each slowed themselves, and are told the others sped up. Written for London alone; opened to every UK city on 18 Dec. The one test of the sentence (`backend/tests/test_score.py:829`) uses a stub whose own trend falls, so it holds the wrong cause in place. Fix: say it only when the growth score fell and the council's own real trend did not; otherwise say its own growth slowed. | `backend/lambdas/score/app.py:1250` | Code |
| I-2 | **14 test files start a server that listens on every network interface, not on the PC alone.** They call `server.listen(PORT, cb)` with no host (re-run: a server started that way answers on the PC's network address, one given `127.0.0.1` refuses), and they serve the whole folder, untracked files included. All 14 run in preflight. Not tried from a second device. The 17 Dec audit's M-5 fixed only `tests/phone-layout-d.mjs`. Fix: `'127.0.0.1'` in all 14, dotfiles and `samconfig.toml` refused, and a test that holds every `createServer` to it. | `tests/favourites-delete-all.mjs:51` and 13 more | Security |
| I-3 | **16 of the 50 Bay Area cities get provenance that breaks our published schema. LIVE.** `context.inputsWithheld` (15 cities) and `context.crimeNote` (2) have no rule, so they go out as `{"sources": [], "method": null}`; `score-demo/openapi.yaml` requires `method` from a list with no null, so a strict generated client can refuse the response. No fixture carries either field. Predates this range (22 and 23 Oct). Fix: both keys in `_DESCRIBES_ITSELF`, and the every-value test run over every council in the registry, not 14 fixtures. | `backend/lambdas/score/app.py:11441`, `:11604` | Code |
| I-4 | **On an upright phone a San Francisco neighbourhood's card never says which neighbourhood it is.** Layout D hides the panel heading because "the card names the place in its own first line"; a neighbourhood has no such line ("A neighbourhood of San Francisco, California ... Not scored"). The sideways block knows the case and keeps the heading. `tests/phone-layout-d.mjs` never opens one. Fix: hide the heading only beside an `.answer-card`. | `index.html:5543`, `:18426` | Frontend |
| I-5 | **"Change profile" on a Bay Area card draws the rankings straight over the live map** (phones and tablets, site and app; pre-existing). It calls `switchTab('ranking')`, not `setMobileView('ranking')`, so the view stays Search, where the panel has no ground of its own; the tab bar still says Search, and focus goes with the hidden button (WCAG 1.4.3, 2.4.3). Fix: `setMobileView('ranking')` when tabbed, then focus the profile in use. | `index.html:18472` | Frontend |
| I-6 | **With the whole map open, choosing the council already on screen appears to do nothing** (upright phones). A REGRESSION from the 17 Dec M-1 fix: `answerKey()` is city plus name, so the observer returns early and `.map-open` stays, while "Results loaded" is announced. Its only other ways out are "Back to the answer" and Escape. A postcode is safe (each search has its own token). Fix: count each new, non-redraw answer into the key. | `index.html:19579`, `:19590` | Frontend |

## Minor Issues

| # | Issue | File:Line | Category |
|---|-------|-----------|----------|
| M-1 | **DATED: on 15 January London's street air sensors disappear, and preflight goes red by itself.** The Breathe London window ends 30 Nov and a file over 45 days old is hidden. Re-run: Kew has "George Street" on 14 Jan, nothing on 15 Jan. `tests/front-page.mjs:695` and `tests/uk-city-panel.mjs:185` expect the sensor with no age rule. Fix: roll the file before 14 Jan, and give both tests the 45-day rule. | `data/breathe-london-sensors.json`, `js/street_report.mjs:76` | Code |
| M-2 | **The new simulator check's Privacy step may be unable to fail** (uncommitted). It passes if any Safari process exists, never asking whether one was running before the press. Fix: end Safari, see it gone, then press. BEFORE the next simulator run. | `mobile/simulator/check.sh:103` | Code |
| M-3 | **An unknown `include=` sends the energy ratings without their credit in `sources`.** `parse_include('foo')` is an empty set, read as "no filter" by one line and as "context not asked for" by the next. `context.epcSource` still carries the credit. Fix: `not include or 'context' in include`, and an unknown field in the test. | `backend/lambdas/score/app.py:12169` | Security |
| M-4 | **The City of London's crime estimate is credited to nobody:** `components.live` names NaPTAN and the NHS only. The 20 Dec test reads the written lines, not lines built per council. I-3's registry-wide test would hold it. | `backend/lambdas/score/app.py:8284`, `:11397` | Code |
| M-5 | **Merton's price fell and its affordability score fell too, with no reason given** (0.9 to 0.8, "The average price here fell 0.4%"). The national band's top moved; that is said only when a price did not move at all. Fix: say it whenever the score moves against the price. | `backend/lambdas/score/app.py:1262` | Code |
| M-6 | **New York is told `?compare=previous` "reports real movement"; its comparison is always zero.** `backend/tests/test_real_growth.py:224` requires the false sentence. | `backend/lambdas/score/app.py:7784` | Code |
| M-7 | **A house price download cut short is still kept for good** (the 17 Dec audit's M-4 fix says it is not). Re-run: 4,000 of a promised 5,000 bytes were kept. Later checks go red, so no wrong figure ships, but a re-run reads the same bad file. Fix: compare with `Content-Length`. | `scripts/build_hpi_prices.py:321` | Code |
| M-8 | **The film poster script writes over live, immutable pictures by default** (`home/films/v1`), against its own line 6. Fix: refuse a folder that already holds posters. | `scripts/render_film_posters.mjs:13` | Code |
| M-9 | **"Nothing links to an unlisted issue" reads only `*.html` and `sitemap.xml`,** so a link from `llms.txt` or `js/` would pass. None exists today. | `tests/test_build_news_pages.py:57` | Code |
| M-10 | **The privacy policy leaves out counted presses.** It says GoatCounter stores "page views, referrers, screen sizes"; `js/count.mjs` also counts named buttons and links, and campaign tags. Never a postcode. Left to legal batch 2 on 31 Oct and missed. Wording is Bill's, with a /changes notice. | `privacy.html:389` | Privacy |
| M-11 | **A person's first name is in the public ROADMAP,** against the organisations-only rule. Fix: delete the sentence. | `ROADMAP.md` | Privacy |
| M-12 | **15 open alerts in the build tools** (`tar`, `domutils`, `css-what`), which Dependabot cannot fix because Capacitor's and ESLint's own packages pin older versions; its jobs fail each day. None reaches a visitor. Fix: npm `overrides`, tried on a branch, or with the move to Capacitor 8.5. | `package-lock.json`, `mobile/package-lock.json` | Security |
| M-13 | **Layers, Legend and "Score where I am" keep the keyboard's focus behind a neighbourhood's card** (2.4.11): `syncMapInert()` looks for a score row, which an unscored place never has. | `index.html:15112` | Frontend |
| M-14 | **Enter on a Rankings row or a saved place drops focus to `<body>`** (2.4.3; pre-existing, the class of the 17 Dec M-6). Fix: from the keyboard, focus the answer's heading. | `index.html:18028`, `:17973`, `:16545` | Frontend |
| M-15 | **The postcode pin pulses for ever and ignores reduced motion** (2.2.2, 2.3.3). Fix: three pulses, a still ring under reduced motion; never a 0 ms duration, which would loop every frame. | `index.html:14670` | Frontend |
| M-16 | **"SEARCHING..." is never seen on an upright phone with an answer open:** it is written only in the heading layout D hides. The sideways rule exempts it. Fixed by the same rule as I-4. | `index.html:5543`, `:13672` | Frontend |
| M-17 | **The film cards do not say they open YouTube,** and `.film-list` lost its list role in WebKit (`list-style: none`). | `home/index.html:1276` | Frontend |
| M-18 | **"Not part of the score." is the last sentence of a 12 px note, up to 76 words long,** on 97 area pages, and nothing says A is the best band. Fix: put it under the figure. | `scripts/build_area_pages.py:303` | Frontend |
| M-19 | **"Every UK council area" overclaims: we cover 97.** In the approved December news issue, its page, and a front-page answer. Fix: "Every UK council area we cover". The issue needs its page rebuilt and the function's changeset. | `backend/lambdas/news/issues/2026-12.json:23`, `home/index.html:1321` | Wording |
| M-20 | **The iPhone button-colour test never reads the Saved tab:** it looks for `favourites`, the button is `saved`, and a missing button is skipped. | `tests/ios-button-colours.mjs:123` | Code |

## Seen in a browser (26 Dec, 17:26 to 17:49, Chromium at phone and tablet size)

- I-4 to I-6 and M-13 to M-16 were each reached on master's map and are real: 16 of the new checks failed there, and none
  of the 237 that were there before.
- I-4 was worse than read: the close button also sat on the card's words. I-5 is worst at 768x1024, where the table lies over
  the map's lines and layer buttons.
- Still unconfirmed, same class as the 17 Dec M-12: whole map open, focus on "Back to the answer", then turn the phone.
- Noticed, not changed: at 768 px the words in the profile buttons touch the buttons' edges (there before).

## Checked and found sound

- **The 17 Dec fixes** I-2, M-2, M-6 to M-10 and M-12 do what they claim; `motionMs()` covers every zoom and flight.
- **Previous-quarter scoring:** each UK city sits at its own previous figures; a city with no table raises.
- **Energy ratings:** all 97 pages' bars equal their printed figures; council counts only, no address-level data in the
  repo; the few-homes rule holds. (Where the register's zip was downloaded to was not looked at.)
- **The app's link listener:** 14 hostile forms tried; everything it rewrites stays on `underflight.app`.
- **Codemagic:** the simulator workflow has no Apple key; the release uploads and stops. All 11 changed npm packages and
  both gems match their registries' hashes.
- **Live headers** on five pages, the unlisted news page (noindex, no token, linked from nowhere on the site), and no CSP
  loosened. No live secret found in the added lines.
- **Dates:** HPI stays in 2026-Q4 at January's release; AIRAC and FAA next move on 21 Jan; the rename dates are gated.

## Summary

- Critical: 0
- Important: 6 (I-1 and I-3 the live API; I-2 the tests; I-4 to I-6 the map on a phone)
- Minor: 20
- Fixed on 26 Dec on Bill's yes, in the commit that carries this report:
  - I-2: all 14 answer `127.0.0.1` only, held by `tests/test_local_servers.py` (red on exactly those 14 first). They do
    not refuse a dotfile by name: bound to this PC, no other device can ask.
  - M-2: `check.sh` shuts Safari and sees it shut before the press. Tried on stand-in tools: with Safari already open and a
    dead link the old script said ok, the new one fails.
  - I-4, I-5, I-6, M-13, M-14, M-15, M-16: in `index.html`, their checks in `tests/phone-layout-d.mjs` (261 of 261 pass; the
    new ones red on master's map). A code review then found the "SEARCHING..." band covering the card's close, or most of
    "Back to the answer", when no strip is under it: it takes its own room there now. The pictures found what the checks had not: the name stood 24 px left of its words, the
    "SEARCHING..." band had round corners, and the profile Change profile now focuses had the browser's own ring (1.96:1). All
    three are put right. The 14 tests of I-2 and 16 more that read the map pass.
- I-1, I-3 and M-3 to M-6, written the same evening, released to the API with the commit that carries these lines:
  - I-1: the reason is asked of the growth score, not the city rank, and names each cause the figures show. The fix proposed
    above was half of it: for all ten councils it speaks to, growth slowed AND the pool's fastest riser got faster (+4.7% to
    +5.1%). Beside it, "other boroughs fell further" (Manchester had passed a borough still rising) now says only what is true.
  - I-3: both fields are declared as words about the response, and the test asks all 152 councils.
  - 2,440 answers (every council and profile, with and without `compare=previous`, and `/v1/changes`) compared with the live
    code's: no score or figure differs, only the sentences, credits and empty entries named here.
  - M-3: `not include`, as `filter_response()` asks it, so an include of unknown fields sends the credit with the figures.
  - M-4: the City of London's crime line names `underflight-crime-estimate` (ours, "estimated", no period), and a test reads
    every credit line SENT for every council, not only the written ones.
  - M-5: a score that moved the same way as its price can only have been moved by the national band, so it says so, with both
    bands (£160k to £700k, now £162k to £691k). Merton is the one council today; a constructed case reaches it in any quarter.
  - M-6: New York's line says its comparison always reports no change because its figures were not refreshed; the test asks
    each city for its comparison instead of requiring the sentence.
- Six more, written on 27 Dec: checks, build scripts and one planning document. Nothing on the site or the API changes.
  - M-1, its test half: both tests' own servers hand out an old sensor file with its window moved to yesterday
    (`tests/sensor-file.mjs`), so what is drawn stays tested and no date turns them red. The proposed fix, expecting nothing
    once the file is old, would have been green and have tested nothing. STILL DATED: the site itself hides London's sensors
    from 15 January until the file is rolled.
  - M-7: the download is held to the length HM Land Registry sends, and to its last line's end where none is sent.
  - M-8: the poster script refuses a folder that already holds one of its pictures, the live folder included.
  - M-9: every kind of file the site serves is searched for a link to an unlisted issue. The old rule saw one carrier in five.
  - M-11: the sentence is out of the ROADMAP (it stays in the repo's history).
  - M-20: the Saved tab is read under its own name with a place in it, and a missing tab fails. Its buttons were sound.
- The four that change what a visitor reads, on Bill's yes to all four (27 Dec), in the same commit:
  - M-10: privacy s2c names presses and campaign tags, with a /changes notice. Reading the counter's own statistics showed the
    finding was short: it also keeps totals of countries, browsers and types of device. Those are named too, on Bill's yes.
  - M-17: "Under a minute each, on YouTube", and the film list has its role back.
  - M-18: "Rated from A, the best, to G. Not part of the score." stands under the figure on the 97 pages, out of the note.
  - M-19: "we cover" in the news issue, its page and the front page's answer; the wording gate refuses it without.
- Open: the sensor file itself (M-1, by 14 January), and the build tools' alerts (M-12), with the move to Capacitor 8.5.
