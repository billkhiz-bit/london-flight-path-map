# Quality gates and preflight

> Moved verbatim from `CLAUDE.md` on 2026-10-17 to keep the session-start file small.
> Preflight stages, blocking vs advisory, responsive/a11y gates, the /aws-debug history.
> Statements are dated as written; re-measure a number before relying on it, and when a
> rule here changes, update the one-line rule in `CLAUDE.md` too.

<!-- CLAUDE.md lines 1154-1210 (2026-10-16) -->
## Quality & Plugins

- Run `/preflight` before every commit — or directly: **`sh scripts/preflight.sh`** (also `npm run preflight`, `make preflight`; all three invoke the same script so they cannot drift apart). Blocking: ESLint (now `.js`/`.mjs` too, not just `index.html`), html-validate, ruff over `backend/lambdas` + **`backend/tests/`** + `scripts/` + `tests/`, **both** pytest suites, **extension extraction + extension e2e + responsive (EVERY public page since 2026-08-22, not just the homepage - widening it found `privacy.html`, `changes.html` and `score-demo/status.html` all scrolling sideways on a phone, the worst of them moving the WINDOW 402px at five viewports off a `position: sticky` header escaping its scroll container; the homepage keeps all TWELVE viewports - ten portrait plus the two landscape ones added 2026-09-01, see the D3 note below - and static pages get the narrow end; now run against SOURCE as the blocking half and against CloudFront as an advisory one — the same split `a11y-source.mjs` makes, because pointed only at live it goes red on a tree that has already fixed the defect and stays red until deploy) + `every city switches`**, plus **`panel says what it measured`** (`tests/panel-caveat.mjs`, added 2026-08-29 - the first gate that ever RENDERED the borough detail panel; nothing had, which is how "undefined only here" reached production) and **`panel contrast, borough (AA)` / `panel contrast, area (AA)`** (`tests/panel-contrast.mjs`, written 2026-09-01 and wired in the same day - it MEASURES the effective contrast of every visible text node itself rather than asking axe, which returns **0 violations and 66 `colour-contrast` INCOMPLETE** over this state because it cannot resolve an effective background, and a gate reading `violations` counts every one of those as a pass. It found **46 nodes below AA**, not the 2 the audit named. It is TWO stages because the two states have different network needs: measured with every offsite request aborted, the borough panel measures 134 nodes at desktop and 87 at phone while BOTH area states fail with `opened=ranking row, score rows=0` - the area panel is reached by a ranking-row click that runs `triggerSearch()`, which resolves the district through `api.postcodes.io`. **That was also the signature of an intermittent red on a defect-free tree**, because the gate allowed a fixed 1200 ms settle; it polls for the state now, bounded at 15 s, so a state that never opens still reds and a slow third party does not) (added 2026-08-06; the responsive audit fails on horizontal overflow **and, since 2026-08-11, on a control past the viewport edge with no scrollable ancestor** — it had always BUILT that list and only PRINTED it when the page itself scrolled sideways, so the city chips clipped by the map container's `overflow: hidden` left it reading "ok" at all ten viewports while three of eight UK cities could not be tapped at 320px; tap-target findings stay advisory because they need judgement; `every city switches` is `tests/city-switch.mjs`, added the same day because nothing had ever clicked a city chip; the e2e loads the extension into a real Chromium and needs `--headless=new`, since Playwright's normal headless uses `chromium_headless_shell` which does not load extensions at all), API-URL drift, **score sanity against the live API** (`scripts/check_score_sanity.py` - **28 probes since 2026-08-12, one per city; it was 16 and ALL LONDON**, which is why postcode scoring could be broken for eleven cities for two days with every gate green. The new probes assert the RESOLVED CITY, not that a score came back, because a London default returns a well-formed error. They caught a live false provenance claim on their first run - Manchester still said "PARTIAL, 2 of 4 inputs measured" two days after v3.6 and v3.7 gave it all four. The only stage that can catch a DATA defect; the pytest suites never reach DynamoDB and Playwright asserts the site against itself), **no em dashes on the 9 deployed pages** (`terms.html` joined 2026-08-05), **self-hosted fonts on all 9** (`tests/fonts-selfhosted.mjs`, serves the repo locally so it validates source before a deploy), **log retention == `privacy.html`** (`scripts/check_log_retention.sh` — see below; it now parses the claim out of `privacy.html` and passes honestly), **WCAG over the SOURCE tree** (`tests/a11y-source.mjs`. **Since 2026-08-31 it scans 109 pages, not 9** - the 9 public pages at **three** viewports (desktop, phone, and phone LANDSCAPE, added 2026-09-07 for audit I11; this said two until 2026-09-11, as did the array's own comment) plus **all 100 under `area/`**, which were in no accessibility or responsive gate at all. The area list is DERIVED by walking `area/`, never written down, and runs at ONE viewport because the generator emits no width breakpoint - a fact the gate ASSERTS by reading `build_area_pages.py` and failing if one appears, rather than leaving it in a comment. Same day, `AXE_TAGS` gained `best-practice`: **`FAIL_MODERATE` had been unreachable since the day it was written**, because all four of its rules are `best-practice`-tagged and the builder asked for WCAG tags only, so axe never RAN them. It was hiding missing `<main>` landmarks on `privacy.html`, `terms.html` and every area page. `failing()` keeps the old bar for everything else, so adding the tag did not quietly promote ~30 more rules to blocking. **It still scans the app's LANDING state only** - the borough panel has never been scanned by anything, and the 31 Aug audit found four defects living there. Original note follows: added 2026-08-10; since 2026-08-22 it also scans the **expanded legend**, because on a phone the legend ships `aria-expanded="false"` and axe does not evaluate hidden elements - so adding a mobile viewport had NOT made the mobile legend reachable, and three headings sat at **1.00:1**, literally the same colour as their background, until measured. It found a second untouched defect on its first run. *Adding a viewport is not the same as reaching the state.* Original note follows: added 2026-08-10 — the Playwright a11y spec scans CloudFront, so an accessibility regression could not be caught until it was already serving users, which is exactly how the locator inset shipped `role="img"` around ten focusable markers; this one serves the repo on 8923 with the CloudFront extensionless rewrite reproduced, and gates the deploy where the e2e one catches a bad deploy), **flood == EA service (georef)** (`scripts/check_flood_georef.py --all --per-class 4`, blocking `net_check` since 2026-08-30 - the ONLY flood gate that crosses a source boundary. `build_borough_bands.py --check` re-derives from the same mosaic, so the two things it compares are the file and itself, and it reported agreement for the whole period the mosaics were mis-georeferenced. This asks the EA's own GetFeatureInfo what it publishes at a BNG coordinate. **Sampling is the gate**: the first version passed the known-bad London file 9 of 9, because the six interior tile blocks were byte-identical and only clipped edge tiles had moved - `spread_samples()` draws one point per grid cell, PERIPHERY FIRST. Proven red at 20-60% across seven cities and green at 100% on all eleven. Carries a `MIN_COMPARED` floor (a class that reached the service twice has not been tested, and reports INCONCLUSIVE, never ok) and a top-up retry, because the EA host throttles and a gate that reds on rate-limiting gets switched off), **crime == ONS Table C4** (`scripts/refresh_crime_from_ons.py --check --all`, blocking since 2026-08-24 - the last of the audit's named gates to gain a per-city floor; its workbook auto-fetches and caches like the HPI stage's, ~1.7s), **map fits its box** (`tests/map-fit.mjs`, blocking since 2026-08-24 - 90 city/viewport combinations including landscape; see the 2026-08-24 memory entry for why nothing else could see a map drawn outside its own SVG), **prices == HM Land Registry** (`scripts/build_hpi_prices.py --check --all`, added 2026-08-10 — the only gate that can catch a PARTIAL VINTAGE ROLL, and written because there was one: London's `avgPrice` matched HPI 2026-05 for all 33 boroughs while its `trend` matched **no** HPI month, under a `CITY_PROVENANCE` sentence telling customers it was HPI. Keyed on **ONS codes, not names** — name matching has failed here five times. `--write` corrects BOTH holders or neither), **degraded + offline fallbacks** (`tests/failure-path.mjs`, blocking since 2026-08-27 - a stalled network, an offline launch and a partial TfL outage. It had been in NO gate at all since it was written: the one file dedicated to "the fallback shipped untested" was itself untested. Pointed at SOURCE for the same reason `responsive` and `a11y` are. Two things were living in that gap - it had been DYING on Node 24 at check 10 of 19 (a route aborted after `unroute`, unhandled rejection, fatal) so it read as a failing gate rather than a crashed one, and its NYC check had been clicking a selector that stopped existing when the switcher went two-tier on 2026-08-11, reporting London's 33 boroughs through a bare `catch` as though the switch had run), **web/native layout split** (`tests/native-sim-render.mjs`, blocking since 2026-08-31 - it and `tests/live-mobile-verify.mjs` were in **NO RUNNER AT ALL**, the 3rd and 4th orphaned gates here after `failure-path`. Two of its three contexts asserted **nothing** - the native and desktop halves measured, printed and compared nothing, so the App Store layout could break in any way and it exited 0. Now proven red both ways against real index.html defects. `live-mobile-verify` is **advisory**, because it reads CloudFront and a source tree ahead of the last deploy is the normal state), and Playwright at `--workers=2`
  - **`log retention == privacy.html` is BLOCKING and now PASSES, honestly (2026-08-06).** It asserts that AWS matches **whatever `privacy.html` §2d claims** — it parses the figure out of the page rather than hardcoding one. Until 2026-08-06 it hardcoded `WANT_DAYS=30` and never opened `privacy.html` despite its name, so the only route to green was the console work, and switching §2d to the honest interim wording left the gate **red on a truthful tree**. `DRAFT_security_retention_passage.md` §2b had flagged exactly this. The rewrite is strictly stronger: it still reds on "page says 30, AWS says None" and additionally reds on the reverse, which the old one could not see. **Both failure directions are proven red, plus an unparseable-claim case.** §2d carries **Version A** ("retained for 30 days") and `check_log_retention.sh` exits 0 against it - 7 live log groups match the page (re-verified 2026-08-21). This sentence said Version B for some time after the page had moved on, which is why the GATE is the authority here and not this file. **The console work in §1 is DONE, and was already done before anyone checked (measured 2026-08-21).** The account holds **exactly 8 log groups, one per live Lambda, every one at 30-day retention, and ZERO orphans** - so the 6 orphaned groups recorded here, and the Signup one said to hold raw emails from 26 Jun-23 Jul 2026, no longer exist. They had aged out under the retention that was applied to them. `flightmap-dev` DOES hold `logs:PutRetentionPolicy` (it lacks only the delete verbs), which is what made the fix possible without a console session. **Re-measure a recorded blocker before working around it.** The historical note: those groups used to **WARN, not fail**, because under an "indefinite" claim they do not contradict the page and deleting them needs `logs:DeleteLogGroup`, which `flightmap-dev` lacks — blocking there would gate every commit in the repo on a console action. When the console work lands, flip §2d back to Version A and the same check validates it. Gotcha: the AWS CLI here emits **CRLF**, so `retention=None\r` never string-equals `None`; the script strips `\r` and that line is load-bearing. Advisory, all TWELVE of them (it said ELEVEN until 2026-09-03, EIGHT until 2026-09-02 and FOUR until 2026-09-01 - the warning two clauses down has now been proven right twice, so obey it, omitting the two data-dependent gates that had been advisory since August - the same "a list of mirrors that omits a mirror is worse than no list" trap this file records about `template.yaml`; **count the `advise` call sites, do not trust this sentence**): Prettier, npm audit, **`p8 == DfE KS4 2023/24`**, **`borough bands == sources`**, **`neighbourhood medians == PPD`** and **`aircraft footprint == DEFRA`** (the last two added 2026-09-01), and **`quiet estimate == DEFRA`** (`scripts/check_quiet_estimate_error.py`, added 2026-09-02). **That one exists because `api/index.html` now PUBLISHES the estimator's accuracy to B2B buyers.** `Quiet Skies` is the headline component and is a geometry ESTIMATE for the great majority of postcodes; its error had been measured ONCE during the v3.8 work and recorded only in this file's prose - a number derivable by nothing, which cannot be re-checked, cannot go stale detectably, and cannot be shown to an auditor as more than a claim. Re-derived over all **35,352** London postcodes DEFRA measured: **MAE 1.879**, median 1.5, p90 4.2, and a signed bias of **-1.74 meaning the estimate reads LOUDER than DEFRA** - pessimistic, which is the safe direction for a noise product. It reproduced the recorded 1.879 exactly. **Do not quote it as a global accuracy figure**: it describes postcodes NEAR AIRPORTS, the only population where DEFRA published anything to compare against. And do not attribute the whole bias to the estimator - Round 4 maps a COVID-suppressed year, so some share is real traffic reduction, and the split is not measurable from what we hold, and **`aws perms == iam-policy.json`** (`scripts/check_aws_permissions.py`, added 2026-09-03; **it found a live outage on its first run** - the console edit applying the Observability statements had REPLACED `FlightMapDeployPolicy` rather than extended it, denying S3, DynamoDB, CloudFormation, Lambda, CloudFront, API Gateway and all four log-read verbs, so **no deploy of any kind could run** and nothing detected it. A capability PROBE, not a policy diff, because reading the live policy is itself denied; it classifies on the ERROR CODE and treats `ResourceNotFoundException` as GRANTED, since authorisation precedes resource lookup - reading that error as a wall is exactly what produced a false "no log access" claim here for five weeks), plus **`deployed == source`**, **`site == /v1/score`**, **`responsive, live`** and **`live web == tabbed layout`**, which run only when `--skip-e2e` is off. **That list named NINE of the eleven** when it claimed eleven, omitting the last two - the same "a list of mirrors that omits a mirror" trap this sentence is itself warning about, one level down. Twelve `advise` call sites, counted 2026-09-03. The four data ones are advisory on their INPUT alone - PPD, the DEFRA GeoTIFFs, the KS4 bundle and NSPL are all gitignored and a fresh clone has none of them, so blocking would red on a file no command restores. Each reports what it compared and refuses to pass on zero.
  - **`tests/responsive.mjs` gained a BOROUGH-SELECTED page state on 2026-08-31**, and it found the result-close `x` **20% hit-testable at every width <=900px** with `elementFromPoint` at its centre returning the sticky search card - a real click did not dismiss, and a screenshot crop showed no glyph at all. Same lesson as the legend state below, one step on: every entry was audited before a result exists, so the COVERED detector was written and had never reached the state that needed it. 55 -> 65 combinations. It also gained an **`[inert]` exemption**, tested rather than named like the two beside it - `closest('[inert]')` is the browser's own answer to "can this be reached", and deliberately NOT `aria-hidden`, which hides from assistive tech while leaving the element clickable. **`tests/selector-widths.mjs` now asserts every city chip is INSIDE the strip at >=901px**, which responsive cannot do: a chip past a scroller's edge is a scroll case and it correctly exempts one. With a mouse there was no way to scroll at all - no scrollbar exists, a vertical wheel leaves `scrollLeft` at 0 - so **6 of 10 cities were unreachable at 901px and Greater Manchester was still off-strip at 1366x768**. The strip wraps at >=901px now; below that the swipeable strip is untouched.

**`tests/responsive.mjs` gained TWO LANDSCAPE VIEWPORTS on 2026-09-01 (audit
D3), 65 -> 71 combinations, and the homepage runs 12 viewports not 10.** A whole
orientation had never been audited, which is how **three separate mobile rules
came to be keyed on WIDTH while HEIGHT was the failing dimension** - the sheet
peek, the layers popover, and the legend cap. At 844x390 the legend showed
58.2px of 427px of content and the chip that would expand it was `display:
none`, gated on `max-width: 480px`.

**The fix that closed it is the SECOND one tried, and the first was recorded in
three documents as the remaining step.** A flat `max(160px, ...)` floor asks for
more height than a 390px-tall viewport has, and a BOTTOM-ANCHORED panel takes
the difference from whatever is above it - here `div.search-box`, the full-width
sticky card at y 54-138, which the legend's own toggle then sat 5px inside. The
cap is now the band that is actually clear, `calc(100dvh - 126px - 146px)` =
118px there. That also **deleted the `min-height: 380px` boundary**: the
constant existed only to keep the flat floor off the city chips, and a
band-derived cap puts the legend's top at 146px throughout the range, so it
cannot reach them. *A magic number whose job is to contain another magic number
dissolves when you compute the real one.*

  - **The report could not name the culprit, and that cost the day.** The
    covered-detector printed `tagName + id` and never the class; `search-box`
    has no id, so it read literally `covered by div` - beside a legend full of
    divs. It prints `div.search-box` now. **When a gate names what it caught,
    make it identifiable: the elements that do the covering are anonymous
    layout wrappers by nature.** And the prescribed fix (make the toggle
    opaque, raise it) was **already committed while the gate still read 1 of
    71** - run the prescription before believing it. Raising it would also have
    passed the gate by covering the primary search input; *a green gate is a
    floor, not the goal.*
  - **The harness carve-out died with the CSS constant it mirrored.** The prep
    floor had been dropped to `vp.h >= 380 ? 40 : 8` to match the design, which
    meant 568x320 passed at a **26px legend against 427px of content**. Uniform
    40px again, proven red at exactly that state. *An exemption that mirrors a
    design constant must go when it does, or it keeps accepting the collapse
    the constant used to justify.*

**`tests/responsive.mjs` gained THREE detectors on 2026-08-23, and every one found a live defect on its first run.** It had only ever asked two questions - is the page wider than the viewport, and is a control past the horizontal edge with nothing to scroll it back. Both are about POSITION. Now also: **COVERED** (a control inside the viewport with something painted on top - `elementFromPoint` at its centre, which is the question a finger asks), **CLIPPED ABOVE** (the vertical twin of stranded; a 711px legend rendering from y=-374 was neither overflow nor past the horizontal edge), and a **legend-open page state**, because every entry was audited in its landing state and on a phone the legend ships collapsed - so the clipped detector could not see the defect it was written for. Two exemptions are tested rather than named: a control parked outside its own scroller is a scroll case (the city chips), and an element that returns into view when focused is the skip-link pattern (**focus it with `transition: none`** - `.skip-link` transitions `top` over 0.15s, so a rect read immediately after `focus()` reports the position it is moving away from, which is how that exemption failed on its first run).
  - **`tests/city-switch.mjs` runs at TWO viewports since 2026-08-23**, phone first. It had run at 1440x900 only since the day it was written to catch six cities that threw on selection - so it had never switched a city on a phone, where the scroll strip, the sheet, the toggle popover and the collapsed legend are all driven by JavaScript that does not run above 900px. 11 cities x 2 viewports = 22 switches.
  - **`backend/tests/` joined the ruff targets on 2026-08-04.** It had been outside every one of them — the suite guarding the score engine was the one directory nothing linted, and it held 4 import-order errors and an S105.
  - **The two new advisory stages both compare DEPLOYED state**, which is why they are advisory rather than blocking. `scripts/check_deploy_drift.sh` compares **134 surfaces** against what CloudFront serves - 16 pages, the **18 files `make data-deploy` uploads** (17 until `data/stations.json` joined on 2026-09-18; measured 134 of 134 on 2026-09-19), and the **100 area pages** - plus a presence pass over `sw.js`'s 20 `SHELL_ASSETS` (drift between commit and deploy is expected, so blocking it would go red on nearly every run). **It covered only the 16 pages until 2026-09-02**, and reported "5 of 16 surfaces differ" on a morning when **all 100 area pages and `borough-extra.json` also differed** - a number over the wrong denominator, which is worse than none because it reads as complete. `tests/area-page-freshness.mjs` did not cover the gap either: it reads the SOURCE off disk, so a rebuilt-but-never-deployed set passes it. The two new lists are **DERIVED** - the data list from the Makefile target that deploys it, the area list by walking `area/` - so neither can freeze the way `copy-web.mjs`'s hand-written list did (F41). Each pass carries its own floor (>=18, >=100 - the data floor was >=17 until 2026-09-19, one below reality, so it could no longer have noticed a dropped file) and all three were **proven red**. `tests/site-api-parity.mjs` compares the score the **live site renders** against what `/v1/score` returns — the only check that reads the *output* rather than the inputs, added after the site and API disagreed on 13% of London postcodes while every component matched. Promote either to `check` once it has a track record; both already exit non-zero only on a measured problem.
  - **Read the exit code, never pipe it.** `preflight | tail` is always 0 — a pipeline exits with its LAST stage's status. That is exactly how `make preflight` reported success on 2026-07-27 while running nothing at all (`make` is not on PATH in Git Bash here).
  - `--skip-e2e` skips **only the eight stages that need the network** - the Playwright suite, the extension e2e, `area pages match the live API`, `flood == EA service (georef)`, `panel contrast, area (AA)`, `changes page explains why` (added 2026-09-07, when that orphaned gate was wired in), and `result close survives a scroll` (added 2026-09-25, audit M-9: it resolves a postcode through postcodes.io), and `noise legend == publishers` (added 2026-09-25: the live half of `scripts/check_noise_legend.py`, comparing both noise scales against DEFRA's and BTS's own styles) (added 2026-09-01; its borough sibling is a plain `check` because the borough panel renders with every offsite request aborted and the area panel does not). (It said THREE and omitted the flood gate from 2026-08-30, when that gate was added as a `net_check`, until 2026-09-01 - this repo's own "a list of mirrors that omits a mirror is worse than no list" lesson, in the paragraph explaining the flag. **Count the `net_check` call sites in `scripts/preflight.sh`; do not trust this sentence.** Note also that `score sanity (live API)` is a plain `check`, so `--skip-e2e` does NOT skip it and a fully offline run still reds there.) **Until 2026-08-28 it was a block wrapper that swallowed FOURTEEN stages while printing SKIPPED for two**, then printed a bare `RESULT: PASS`. Eleven of the twelve it hid never touched the network at all: `local smoke`, `degraded + offline fallbacks`, `locator inset`, `selector tiers`, `every city switches`, `map fits its box`, `UK city panel`, `area pages carry real data`, `layers paint only real data`, `responsive, source` and `WCAG source scan` all serve the WORKING TREE, which is precisely why they exist - they gate the deploy. So the flag documented as "skip Playwright (hits the live site)" was really a way to get a green run by not looking, and it hid exactly the gate set that caught every defect in the tabbed-default flip. Now `net_check()` marks the three per stage, a skipped stage still prints its own line **in its own position** (a stage that vanishes from a report is indistinguishable from one that passed), and a run with anything skipped reports `RESULT: PASS (INCOMPLETE - network stages skipped)` and names them. Report went from 20 stages to 32. `--fix` auto-fixes what is auto-fixable.
  - Rewritten 2026-07-27 after the gate produced a false green, a false red, and silently omitted the 167-test root suite. Change what blocks in `scripts/preflight.sh`, **not** in the skill file.
- Run `/careful` before touching live AWS resources, blocks destructive commands
- **`/aws-debug` WORKS - all four log verbs granted, verified 2026-09-04.** The cause of the 3 Sep outage is now ESTABLISHED, where that entry could only say it was not: **`FlightMapDeployPolicy` had been REPLACED by the three Observability statements rather than extended by them**, so every verb outside that block was denied. The whole of `backend/iam-policy.json` was pasted back on 2026-09-04 and `scripts/check_aws_permissions.py` reported **18 granted, 0 denied**; **re-pasted 2026-09-28 with the I17 and headers verbs: 23 granted, 0 denied** (the file carries a `REPLACE_WITH_YOUR_AWS_ACCOUNT_ID` placeholder - substitute it and diff against the live JSON before any paste, OPERATIONS s3.8); the blocking `log retention == privacy.html` gate is green on 8 live groups at 30 days with zero orphans. **`backend/iam-policy.json` is APPLIED, not aspirational** - but only across the 18 actions the probe can safely exercise. It says NOTHING about the other 92, which are destructive or stateful and deliberately unprobed. The two loader comments that called the file aspirational were corrected on 2026-09-28, and **`dynamodb:BatchWriteItem` was re-probed 2026-09-29: `ValidationException`, i.e. GRANTED** (the August NSPL roll ran on it in 58 minutes). **Three lessons outlived the outage, and are why this entry is kept rather than deleted:** (1) **a permission is a timestamp, not a property** - this line has now been wrong in BOTH directions inside four days, so run the probe rather than reading the sentence; (2) **a Lambda's log-group suffix changes whenever CloudFormation REPLACES the function**, a missing group answers `ResourceNotFoundException`, and a probe reading exit status alone turns that into a false permissions wall - resolve names, never hardcode a suffix, and classify on the ERROR CODE; (3) the hazard sat in prose for five weeks and **converting it to a check is what found the outage** - the probe caught it on its first run, and nothing else could, since `iam:ListAttachedUserPolicies` is itself denied. The mirror-drift note that used to sit here - the command list at the top of this file contradicting this bullet - is resolved: **both lines were corrected together.** See `OPERATIONS.md` section 6.
- Use **context7** to look up D3.js, AWS SDK, or SAM docs before using unfamiliar APIs
- Use **security-guidance** when editing Lambda functions or API Gateway config
- Use **code-review** on all changed files before committing
- Use **frontend-design** when modifying the UI in index.html

**THE E2E SUITE TESTS THE LIVE SITE, NOT THE REPO (2026-10-23).** `playwright.config` sets `baseURL` to the
CloudFront origin, so `npx playwright test` (preflight's `net_check "Playwright e2e"`) audits production. A spec
that waits for something only the SOURCE has (the front page's `#ans-example`, built before its deploy) turns
preflight red until the deploy, and a gate that is red by deploy order teaches people to ignore it. So such a wait
applies only where the page carries the element (`settled` in `tests/e2e/accessibility.spec.js`): it passes on the
live page before the deploy and waits for the example after it.

## A failing check's own FAIL line must be shown (2026-10-26)

Preflight printed only the LAST 25 lines of a failing check. `WCAG source scan` (`tests/a11y-source.mjs`, ~70
lines) failed inside the planes-overhead preflight with a tail of nothing but OKs: the failing page sat in the desktop
or phone pass, above the tail, and was lost. Four runs of the scan alone then passed (137 s each). The one clue was
the live-API stub count: 4 lookups intercepted, where every passing run counts 6 (the front page's example makes 2 per
viewport), so in one pass the front page's example never ran and the scan's 30 s wait (`renderedWhenFn`) failed it.
The planes block cannot cause that: `render()` shows the answer first and fills `#ans-planes` unawaited. Unexplained,
so recorded as a flake RATE (1 in 5 at the time), not a pass. `check()` now prints the check's own FAIL lines first
(`    ! ...`), then the tail, so the next one names its page; proven on a stand-in whose FAIL line sat 40 lines up.

Same run: `tests/approach-strip.mjs` asserted "all 8 section links are pills" and went red when How it works gained
a ninth section (planes overhead). A count of 8 would also have PASSED a ninth section added without its link (a
missing pill keeps the count at 8). It now asserts the SET: one pill for every `section[id]` after the strip, in page
order; proven red by removing the planes pill.

## The preflight spent the public demo key through an "open" route (2026-10-31, audit M-2)

The demo key used 3,467 of its 5,000 calls in October, which read as visitors about to exhaust it. The score
Lambda's `[API_REQUEST]` log (route, status, key ID only) said otherwise: of the key's 1,724 calls in the 14 days to
31 Oct, 1,600 were `/v1/regions` and 124 `/v1/score`, and the regions calls came in bursts of 8 and 5 per 10 minutes at
each preflight's browser stages (23:30/23:50 on 30 Oct after preflight-8, 15:20/15:40 on 31 Oct during preflight-D),
never between 01:00 and 11:00. `tests/stub-live-api.mjs` (2026-09-11) answered only `/v1/score`, on the premise that
`/v1/regions` is unauthenticated and "costs nothing"; but `score-demo/status.html` sends `X-Api-Key` on its regions
probe too, and API Gateway counts a keyed request against the key's usage plan whatever the route (the usage totals
matched the log counts WITH the regions calls). The stub now sends every non-score request to the API host on without
the key (`route.fallback` with the header removed; the route is open, so the page renders the same answer). Proof is
the same log: the demo key's calls during the next full preflight, against 13 per run before. Lesson: an "it costs
nothing" premise is a measurement to repeat, not a fact to keep.

## One log for every preflight run (2026-11-08)

Bill's progress panel (4 Nov) shows a job only when something writes `~/.claude/progress/job.json`, so a run he
started himself showed nothing. `preflight.sh` now runs itself again through `tee .preflight/last.log`. The trap is
the one this file's header records: a pipeline exits with its last stage, tee, always 0. So the inner run writes its
code to `.preflight/last.exit` and the outer run exits with that (none there exits 2). `tests/test_preflight_log.py`
runs the real block, cut from the script, in front of a stand-in exiting 0, 1 and 3; replacing `exit "$code"` with
`exit $?` turned the 1 and the 3 into 0 and the test red. The pointer's stage count and expected time come from the
previous run's own log and `last.ms`, never a number typed in (107 had been quoted; 8 Nov's run had 109). Edit
`preflight.sh` only where no run is going: sh reads a script as it runs it.

## A flaky publisher, and a gate that could not fail (2026-11-12, night)

**DEFRA's freshness row.** Every preflight on 12 Nov ended "PASS (INCOMPLETE)" on `check_data_freshness.py`'s DEFRA
row. The afternoon's note blamed the Round 5 address for hanging; measured at night it answered 404 in 0.1 s, and the
hang was Round 4's AIRPORT service, about one request in three, with or without the one-byte Range header (three tries
of each: one ranged and one plain request hung, the rest answered in 2-7 s). A Range header was briefly blamed on one
pair of tries: repeat a timing before naming a cause. `resolves()` now asks a request that got NO answer (a timeout or
a dropped connection) again, three times at 15 s; a 404 is still "not there" at once, any other status still raises,
three silences still raise, so a real outage stays INCONCLUSIVE (`tests/test_data_freshness.py`, red on one try).

**A heredoc made a gate that could not fail.** The new focus-ring test (M-16) was appended through a Python script fed
by a Git Bash heredoc: the heredoc turned `\\b` into `\b`, Python wrote it as a BACKSPACE character, and the regex
`\x08(solid|...)\x08` matched nothing, so the gate passed on the very file it was written to catch. Two more traps
hid it: the Read tool does not show control characters (the line looked right), and a "fix" sent through the same
shell quoting left the bytes as they were. Only the red proof caught it: green on the committed map's three dark rings.
The same night a heredoc turned `report\\'s` into `report's` inside a JS string, and the front-page suite died on a
syntax error. Rules: write any test text with backslashes or quotes with the Write or Edit tool, never a heredoc; scan
touched files for control characters (bytes under 32 other than tab, LF, CR) before a commit; and never trust a new
gate until it has gone red on the defect.

**A reaped preflight keeps running (2026-11-12, night).** Claude Code stopped a background `sh scripts/preflight.sh` for
low memory and reported it killed, but only its outer shell ended: six `sh.exe` preflight processes, the local server on
8123, `tests/front-page.mjs` and five headless browsers (about 1 GB) ran on, and a hand-run `tests/search-guide.mjs` then
failed with EADDRINUSE on 8981, held by the orphan's own search-guide stage. A search on command lines containing the repo
path missed them all (they name `tests/...` relative). After a stopped run, list `sh.exe` with `preflight.sh` in its
command line and every process under them (PowerShell `Get-CimInstance Win32_Process`, by `ParentProcessId`), end those
alone, never another session's `node` (the MCP servers), and treat that run's log as void.

**The rule above was broken twice in a day (2026-12-23).** Claude Code stopped two full runs for low memory: the first
after all 101 blocking checks had passed, nine advisory ones left; the second at 80 of 101. The session had not read this
section, and finished both in parts: the nine advisory checks by hand, then the other 21 from a copy of `preflight.sh`
that skipped the stages its log marked PASS (exit 0). No orphan was running either time and no tracked file had changed
since each run began, so every check did pass on the files committed (`5d30122f`, `682e9ea3`), and CI passed on both.
Still, no single run said PASS, and a log is what this rule says not to trust. The PC was short, not the gate heavy:
Chrome held about 11 GB, Blender 4 GB and another session's runaway `grep` up to 6.6 GB of 32. A third run settled it that
evening: started with 14.2 GB free, Blender closed and no process left from the others, it went through whole in 50
minutes (exit 0, 101 of 101), Chrome still holding 10.5 GB. So BEFORE a run, read free memory and name what holds it; if a
run is stopped, free some and run it again whole. Two stages need the key when run by
hand (`set -a && . ./.env && set +a`): `tests/site-api-parity.mjs` and `tests/area-page-freshness.mjs`, which exit 2 and 1
without it and read like failures.

**A Playwright look is a user gesture (2026-11-14).** The midnight preflight of 13-14 Nov went red on one check, "an answer
by a link ends the guide but does not remember it: ended=true seen=1", while N65's track download loaded the PC; alone it
passed twice. The map was right. The map remembers the guide only after a user activation
(`navigator.userActivation.hasBeenActive`), and Playwright runs its selector waits and evaluates through
`Runtime.callFunctionOn` with `userGesture: true` (playwright-core 1.58.2, `crExecutionContext.js`). A probe page logging its
own `hasBeenActive` to the console read false after `goto` and true straight after the first `waitForSelector`. So the test
handed the page the activation it was checking was absent, and passed only while the map's boot (boundaries, then
`bootFromQuery`) beat the test's first look. Holding `/data/london-boroughs.json` back 1.5 s reproduced the red every run.
The fix in `tests/search-guide.mjs` step 4: an init script watches `.search-box` and logs `search-guide-ended` when the
`guide` class leaves it; the test waits for that console line before any look, and keeps the 1.5 s hold so a slow boot is
reached on purpose. Proven: green with the hold, red on a map that always remembers. Rule: a test of what a page does
without activation (sticky activation, autoplay, a popup, `requestFullscreen`, clipboard writes) must not touch the page
before the page has acted; let the page say when.

## CI ran no root tests for two days, and only "Run failed" emails said so (2026-11-27)

`tests/test_planes_open_data.py` (built 2026-11-25, live with `cdf70f9f` on 26 Nov) read `data/planes/airports.json` at
import. `data/planes/` is gitignored, so on GitHub the file is absent, and pytest stopped collecting the whole root suite
("Interrupted: 1 error during collection"): six red master runs, none of the 1,886 root tests run, while local preflight
stayed green because the data is on this PC. Found on 27 Nov only because a GitHub "Run failed" email sat in the inbox
during an unrelated Gmail task. It is the third outage of this shape: ci.yml records 31 Aug (numpy, pillow, then pyproj)
and 3-19 Nov (scipy), each "unseen". The fix (`8e122fb7`): the four checks that need the planes files are
`unittest.skipUnless(HAVE_PLANES, NO_PLANES)`, saying why; the page, Makefile and git checks run everywhere. Proven both ways
in a fresh clone (`git clone --depth 1 file://<repo> <scratch>/ci-sim`, which has no gitignored data, as CI has none): the
old file reproduced CI's collection error, the new one gave 3 passed and 4 skipped, and the whole root suite 1,886 passed,
9 skipped; then the real run on GitHub. Rules: a test reads gitignored data only behind a skip that names it, never at
import; prove a CI fix where CI's inputs are, not where yours are; and read `gh run list --branch master` at session start,
because a red run can mean that nothing ran at all.

The same day showed the reach of the wording gate: `scripts/area_summary.mjs` printed "no measured aircraft level exists"
of DEFRA's contours (a DEFRA figure is modelled, never measured), unseen since September because
`tests/test_public_wording.py` reads what the Makefile UPLOADS, and the one-pagers leave by email. Reworded, and its prose
now gives road noise to one decimal, as its table does ("is 53" beside a guideline of 53 had been 52.8).

**A RED GATE FROM A PORT, NOT A DEFECT (2026-11-30).** The full preflight for the score 404 reason code went red on one
check, "area route crossings == page", with `page.goto: net::ERR_UNSAFE_PORT at http://127.0.0.1:1720/`. The script
served the site on `server.listen(0)`, Windows chose 1720, and Chromium refuses a short list of ports outright (1720 is
H.323). Windows usually hands out ephemeral ports from 49152, but this PC's range starts at 1024 (`netsh int ipv4 show
dynamicport tcp`: 64,511 ports), so about 19 of them can fail a run at random. Nothing in the change under test was
involved, and the check passed alone on the next port. `scripts/build_area_route_crossings.mjs` and
`scripts/render_bay_area_share.mjs` (the only two `listen(0)` callers) now ask again while the port is on Chromium's
list; the tests take fixed ports. An earlier preflight that day had hung for 74 minutes in `tests/map-fit.mjs` after
the session that started it was closed: a run outlives its window, so look for a stuck `node` child before trusting
an old log, and start a fresh run rather than waiting on it.

**A RED GATE FROM A LOST REPLY, NOT A RELOAD (2026-12-31).** `tests/map-fit.mjs` stopped twice in a day, once alone and
once in a full preflight, with "Execution context was destroyed, most likely because of a navigation". Nothing had
navigated: Playwright uses that sentence for any protocol error it does not recognise, and the browser's own words,
read with `DEBUG=pw:protocol`, were "Promise was collected". The test ran `page.evaluate((id) => switchCity(id), id)`,
which returns the switch's promise, so the reply waits on a promise nothing on the page holds. Asked at the moment of
the failure, the page had the new city's outlines and labels drawn and no reload. Measured on the test's own calls: 3
replies lost in 576 switches on the branch with the map's streets, none in 576 on master, too few to say the streets
matter (a loop written to reproduce it made the same call 1,008 times and lost none). `tests/to-city.mjs` now has the page keep the outcome and reads it
from there; it is red on a switch that throws before the drawing or after it, on outlines that never came, and on
another city winning. Used by the four tests that switch city most (map-fit, layer-honesty, panel-caveat, and
phone-layout-d's loop of names); 36 single switches in six tests, uk-city-panel's 17 the most, still use the old call, so an "Execution context was destroyed" from one of them is probably this.

**FOUR DEFECTS ON A PHONE ON ITS SIDE THAT EVERY GATE PASSED (2026-12-07).** Bill saw, at 568x320 on the live map, an
empty box where the legend should be. `tests/responsive.mjs` passed all 142 combinations because each of its checks asks
about a control's CENTRE: a tap at the centre of a button 38% shown still reaches it, and nothing was off the screen.
Measuring around it found three more:
- THE LEGEND'S BUTTON CUT BY ITS OWN BOX. The closed legend kept its landscape height cap, so its 32 px sticky toggle had
  a 26 px window inside a framed box: a frame and a grey bar. Closed, it is now uncapped and drawn as one dark chip.
- THE RESULT CARD'S x UNDER ITS OWN BAND. `position: sticky; top: 0` pins to the scroller's CONTENT edge, below its
  padding, so the 36 px band reserved for the close button stayed empty at every phone size and the button sat beneath
  it (72% shown at 568x320, where the card's window is 62 px). `top: -36px` with the negative margin on the top pins it
  IN the band. Moving the margin alone changed nothing: measured, not assumed.
- SLIVERS OF SWITCHED-OFF CONTROLS. With a result open `syncMapInert()` makes the map's children inert; at 568x320 the
  tops of the legend and "Score where I am" still showed above the card. Inert chrome in the search view is now
  `visibility: hidden`.
- THE MAP LEFT SWITCHED OFF, AND CHIPS NO TAP COULD REACH (both live since the search view's redesign). NOT FOUND and
  CONNECTION ISSUE replaced a borough's card without measuring again, so the whole map stayed inert; a
  MutationObserver on `#sidebar-content` now measures while anything is inert (it only GIVES BACK: measuring on every
  change took the controls away under a postcode's card too, which `tests/search-guide.mjs` M-14's keyboard path
  needs, and whether it should is a decision of its own). And the D6 rule inerted EVERY child once the panel's box held
  the map's, measured when the panel was opaque: the clear top of today's search view left the city chips drawn,
  uncovered and dead at every phone size. Each covered child is now hit-tested at its controls' centres first.
Two checks joined `responsive.mjs`: CUT (a sticky control its own scroller cuts short: red on the live CSS, 3 of 142)
and DEAD (a control drawn, uncovered and inert: a hit test skips an inert node, so one that lands on the control's own
ancestor means nothing covers it). `tests/outside-coverage.mjs` gives the map back after both messages, red without the
observer, but only once it waited 1 s after the card: the card's own second measure (a frame + 350 ms) cleared the flag
by itself after a fast message, so the first version of that check passed on the defect.

**AN ANSWER NOBODY COULD READ, AND EVERY GATE GREEN (2026-12-10).** The same phone, the next defect: with a council open
at 568x320 the result card had a 62 px window and none of the answer's words in it (117 px at 667x375, 132 at 844x390).
The gates ask whether a CONTROL can be pressed; none asked whether the ANSWER could be seen. Bill picked B of the mock-up
(claude.ai/artifact/Y2cbF7L2bQLJM3pSv7G9HV): map on the left, answer on the right. What the build taught:
- NARROW THE MAP'S OWN BOX, don't slide the map under the card. Every reader of the box (the fit, the fly to a postcode,
  the tiles) then follows by itself. The condition is written once, in CSS; the script reads `--answer-beside` through
  `answerBesideMap()`.
- A BOX CAN CHANGE WITH NO WINDOW RESIZE. Opening or closing an answer flips the layout and fires nothing, so a
  `ResizeObserver` on `#map-container` redraws, keeping the map's middle and zoom.
- THE CARD HAD BEEN HIDING A FAULT. Every reveal dispatches `resize`, and 160 ms later `redrawForViewport()` emptied the
  map's group, the postcode's pin with it. On a phone the card covered the map, so nobody saw; beside it, it shows.
- AN ANSWER ONLY, because that is what Bill picked; a MESSAGE keeps the old layout, and that one is still poor. NOT FOUND
  lies over Layers, "Score where I am" and most of the map on a phone on its side (councils a finger can reach: 0 of 33 at
  568x320, 6 at 844x390), as it did before. `tests/outside-coverage.mjs` passes on it because it reads `inert` and
  `visibility`, never a hit test. The first build put messages in the right-hand column too: all 33 councils in reach and
  the words in full, but Layers and the location button put away. Open, not built. That test's "covered" step read the
  legend, which now stays live beside an answer, so it reads Layers instead.
  BUILT 2026-12-11 (Bill's pick A of the mock-up claude.ai/artifact/Sq2fUqboP7Wmjqb7RLvwJg): a message (`.empty-state`
  but not `.no-result-yet`) joins the answer in the same `:is()`, so one rule lays out both. Measured on the live site
  first: EX1 1HS's message box was 62 px holding 164 px of text, one line showing. With it, More became a sheet on a
  phone on its side (8 of its links had been in reach at 568x320). `tests/sideways-more.mjs` reads every LINE of the
  message through a Range's client rects, never the paragraph's box, which can start on screen and end under the tab bar.
  The first build put the message in the column and still showed ONE line at 568x320: the upright rule that caps a
  message's card (`max-height: calc(100% - 201px)`, so the map shows beneath it) applied beside the map too, where the
  column is the whole height. The test was red on every size until the sideways rule set `max-height: none`; then the
  last two lines of "Not covered yet" still fell under the tab bar, centred at line-height 1.6, and left-aligned at 1.45
  (a column reads as one) fitted 11 lines in 176 of the column's 209 px. Measured with a `<style>` injected into the
  local page per trial, before editing the file.
- READ THE PICTURE BEFORE WRITING THE REASON: the first note here said a message "keeps the controls in reach". The
  screenshot showed the card on top of them.
- 540 PX IS A FLOOR ON PURPOSE: an upright phone with its keyboard open can be under 500 px tall too.
`tests/sideways-answer.mjs` reads the headline line by line with a hit test, taps another council, zooms away and back,
turns the phone, and checks the places the layout must not reach.

Twelve mutants, then a code review that still found four defects in a green build, because every mutant broke a line I had
thought of and none reached a state I had not:
- A CITY DRAWN TWICE. `switchCity()` empties the map, waits for the outlines, then draws. The new observer redraws at once,
  so closing the answer in that wait drew every layer a second time (Flight paths switched off stayed on show), and pressing
  Search flew the new city off the screen. `outlinesComing` now makes a redraw fit the map and draw nothing in that wait. A
  window resize in the same wait had always been able to do it.
- "SEARCHING..." SAID IN A TITLE I HAD HIDDEN. Hiding an element means asking what else it says. `saySearching()` puts the
  word in a span of its own, which the stylesheet sees and the next title removes: no flag to clear.
- THE VISITOR'S ZOOM UNDONE BY A BROWSER BAR. "Bring the place into view" ran on every redraw; it now runs for a new
  answer or a changed box, and only a new postcode may change the zoom.
- A CARD PLACED BY A TAP ON A MAP THAT THEN MOVED (the planes layer's district card). My first fix asked whether the answer
  was beside the map before and after the wait: the council's own click had opened it before that code ran, so both said
  yes. It asks how the map is FITTED instead.
- "IT CLOSED" PROVED NOTHING: a finger through a dead planes card reaches the map, and a tap on the map closes the card
  too. The check records what the finger landed on.
A San Francisco neighbourhood has no score and so no `.answer-card`; it is an answer all the same (`.place-facts`).

### A check that passed by being quick (2026-12-10)

`tests/search-guide.mjs` M-14 (Escape closes the Layers popover, then the card) went red in preflight on this branch, and the
branch had not touched it. Run 8 times each on master's page and this one: 8 of 8 at full speed, 0 of 8 with the CPU at a
sixth, both pages. An upright phone's card covers Layers, and `syncMapInert()` switches it off about a third of a second
after the answer when the score rows are already drawn, as they are with the test's quick answers. The step passed only by
pressing Enter first. It now holds the measure off and gives the controls back, then tests the two Escape listeners; with
the card's own test of `defaultPrevented` taken out it is red. Moving it to a phone on its side was the wrong first fix:
Layers is hidden there while an answer is open, on purpose.

### An upright phone: layout D (2026-12-14, Bill's pick)

Bill asked for the app "as mobile friendly as possible". Stitch drew five layouts (A to E; one Stitch project per draft,
each read back by its thumbnail, each checked pixel by pixel for colours it had swapped); he liked B and C, and picked D
of their two combinations (claude.ai/artifact/Eos8LbeTHjusgDdAzmxWW9). Upright, the full map had had three bars before the
answer (country tabs, 8 px city chips on 24 px targets with half the cities off the screen, the search card) and a heading
band, an answer floating over a map nobody could see, and findings as half-width tiles. D: one top bar (the city as a
menu, then the search), the map in a strip under it with the pin in it, the card under the strip with its close inside,
the findings as rows. Below 540 px wide only, so a phone on its side (at least 568 wide) keeps the 10 Dec layout.
What the build taught:
- A CUSTOM PROPERTY IS READ BACK AS ITS WORDS. `--strip-h: clamp(120px, 17dvh, 168px)` came back from `getComputedStyle()`
  as that text, `parseFloat` made NaN, and the script saw no strip: the pin was aimed at the old middle, under the card.
  `@property --strip-h { syntax: '<length>' }` makes the browser compute it to px.
- A FLIGHT AIMED ON ONE PROJECTION, LANDED ON ANOTHER. Opening an answer hides the hint, the bar shortens, and the redraw
  160 ms later fits the city to a taller band: the projection's y moved 454 to 427. The flight, already under way and
  aimed with the old projection, put the pin 54 px above the strip's middle, under the bar; `showSubjectOnMap()` leaves a
  flight alone. Logging the projection every 100 ms found it; reading the code had not. The redraw now stops a new
  subject's flight under the strip and flies it again.
- A SAFETY NET HID THE DEFECT FROM THE TEST. The first test passed with that fix taken out: on a first visit the Try chips
  make the bar 109 px, the miss is bigger, the pin leaves the strip, and the second look 500 ms on brings it back. A
  returning visitor's miss stays INSIDE the strip, where the second look does not act. The test runs both, and asks for
  the strip's MIDDLE: "clear of the edges" passed the pin 18 px inside the top.
- TWO ESCAPE LISTENERS ON ONE NODE RUN IN THE ORDER BOUND. The close's own, bound first, took the key from "the whole map"
  and closed the answer: the new one listens in the capture phase.
- A MENU HUNG FROM A CARD OF CHANGING HEIGHT. Hung from the search card's foot, it ran 10 px under the tab bar at 320x568,
  where the hint makes the card 75 px tall; it hangs from the bar's row (56 px) now.
- A GATE CAN HOLD A DECISION NOBODY WROTE DOWN ELSEWHERE. I hid the search on Rankings and Saved as "a second search box";
  preflight's `native-sim-render.mjs` asserts it on every tab, a choice of the May redesign (90169af7, "search box visible
  across states"). Kept, as D's bar: and the picker on Rankings changes the ranking's city, which nothing on that tab could.
- MASTER'S CLONE HOLDS DATA A NEW WORKTREE DOES NOT. The answer card measured shorter on the branch at 568x320 and 1366: master's
  clone holds the gitignored planes counts, so its headline led with the planes. Copied in (never a junction), every box and
  the map's zoom matched master at 844x390, 568x320, 600x960 and 1366.
`tests/phone-layout-d.mjs` reaches each state on purpose at 320, 390 and 440 (and a first visit at 390), and holds D to
upright phones; red on master and on five mutants. `city-switch.mjs` goes through the picker upright and the chips on its
side (844x390 joined it, or no phone pressed a chip any more); the city chips stay the registry's one holder.

#### What the weekly audit found in D three days later (2026-12-17)

D had no single moment for "a NEW answer arrived". Its `MutationObserver` on the panel fired on every change of the
panel's children, redraws included, so the council figures landing late closed the whole map under the visitor and
dropped the focus to `<body>` (M-1); and the close cleared too little: `#tab-analysis` is hidden with `display: none`,
which KEEPS a box's scroll offset, so after reading down and closing, the next answer came back 300 px down with its strip
folded and the pin under the card (I-2, which predates D: D turned it into "no strip, pin hidden"). Both now key on the
SUBJECT (`answerKey()`, the idea `keepPlace()` and `redrawForViewport()` already used), and the close resets the scroll
before it hides the card, since a reset on a hidden box does nothing. A keyboard close (Enter on the x, or Escape) now
focuses the search box, read at the press as the locate button's rule (`:focus-visible`, or the Escape path's own flag),
and a tap moves nothing (M-6). Escape with Layers open on the whole map closed both, because the whole map's listener runs
in the capture phase, first (M-2). Turning the phone with the city menu open left it open and hidden (M-12). The map's
flights ran at 450 ms under reduced motion because F-UX-11's CSS cannot reach a D3 transition (M-11, `motionMs()`).
"Back to the answer"'s ring stood 2 px outside the pill, in its own shadow over the routes (M-7: inside now, 3.6:1), and
with WCAG text spacing at 320 a row's name ran into its verdict (M-8) and a score value off the card (M-9). The test
measures TEXT extents through a Range for those two: the boxes stayed put while the text overflowed them, so a box
measure passed on the defect. Each step was proven red on master's `index.html` through the test's `SKY_INDEX`.

The picker cut seven of twelve city names at 320 (M-10; Bill picked two lines over short names or a wider picker). Its
first check compared each name's text with the PICKER's box and failed only two cities on master: the ellipsis clips at
the name's own box, and the picker's padding and chevron gave a cut name 24 px to spill into. Against the name's own box
it failed exactly the audit's seven and two, and then every city on the branch, London too: a 13 px text box stands about
1 px above a 1.15 line by the font's ascent. Up and down it now allows 3 px, where a clamped third line would be ~15 px
out; left and right stay exact.

### A default colour that only Apple's system paints (2026-12-25)

The first pictures from Apple's simulator showed the map's profile buttons in bright blue words and SAVE 1 px from its box's
edge. A `<button>` does not inherit `color`: with none of its own it takes the browser's, black on Windows and `#0088ff` on
iOS 26, which is 3.37:1 on the buttons' `#fafaf9`. axe, the contrast checks and every screenshot run in Chromium or in
Playwright's WebKit, a Windows build that paints them black, so all were green for as long as the buttons had existed.
- `tests/ios-button-colours.mjs` puts iOS's rule into a cascade LAYER, which loses to any unlayered rule as a browser's own
  default does, and refuses whatever is DRAWN in that blue, through the map's phone and desktop states and with every
  hand-written page's phone menu open. Red on the page before the fix (18 failures), SAVE's two words among them.
- The first scan counted buttons that were not drawn, and blamed the Menu button of fourteen pages whose phone rule already
  says `color: inherit`. Count what is on the screen, or the finding is about a state nobody sees.
- The fix is one rule, `:where(button) { color: var(--dark) }`: no specificity, so every rule that names a colour wins.
- SAVE: the phone's touch-target rule sets `padding: 0`, and on 10 December only the sideways layout put it back. It is put
  back beside that rule now, for both.
- A default that differs by system is a question for each control: fonts, `select`, date boxes and `-webkit-appearance`
  too. Nothing else was seen in the ten pictures; nobody has looked for it page by page.

### What the third weekly audit found in D, and what only the pictures found (2026-12-26)

- **D was built round the answer card, and one place has none.** The panel's heading is hidden because "the card names the
  place"; a San Francisco neighbourhood is facts with no card, so nothing named it, its words ran under the close button, and
  `syncMapInert()`, which looks for a score row, left the map's buttons in the Tab order behind it. When a rule hides
  something because another thing says it, list the states that do not have the other thing.
- **The 17 December fix made its own fault.** `answerKey()` knew an answer by its place, so the council already on screen,
  chosen again with the whole map open, was "the same answer": the map stayed while "Results loaded" was read out. An
  answer is an EVENT: `placeAnswers` counts each one asked for, and a redraw does not raise it.
- **A tab is not a view.** "Change profile" called `switchTab()`, right on a desktop; on phones and tablets the view stayed
  Search, whose panel has no ground of its own, and the table lay over the live map. No test had pressed that button there.
- **The checks passed and the pictures did not.** With every new check green, the first screenshots showed the name 24 px
  left of the words it heads, a band with round corners under a square bar, and the browser's own amber ring (1.96:1) on the
  profile that Change profile now focuses. The ring check had been written against white, on a card that is dark: `ring()`
  now reads the colour behind the element. Look at the picture before calling a layout done, then hold what it showed.
- **The strip has three states and the first check reached one.** Laid over an open strip, "SEARCHING..." is right; with the
  strip folded or the whole map open the same band hid Save and the close, or "Back to the answer", and let a tap through
  to them. A code review found it, not a test. A thing laid over the strip is tried open, folded and with the whole map.
- **Two tests share a port** (`layer-honesty` and `uk-city-panel`, 8925), harmless in preflight, which runs them in turn.
  Run beside each other by hand, one dies at once with `EADDRINUSE`: read the output before believing the exit code.
- **`listen(PORT, cb)` answers the whole network** (I-2). 14 tests did, serving the folder with everything in it. The 17
  December audit had fixed the one file it was shown. `tests/test_local_servers.py` reads every test and script instead.

**Five checks that could not say no (2026-12-27, the 26 December audit's M-1, M-7, M-8, M-9 and M-20).** Each was green for a
reason other than the one it gave.
- **A date in someone else's file is a date in the test** (M-1). Two tests expected Kew's and Battersea's sensors; the site
  hides a sensor file 45 days after its window ends, so both would have gone red on 15 January with nothing changed. The
  audit's own fix, expecting nothing once the file is old, is green and tests nothing until the next file. The tests' servers
  hand out the same rows with the window moved to yesterday instead (`tests/sensor-file.mjs`); the rule is held on made-up
  rows, and `check_data_freshness.py` says when a newer file is due. Aged by hand, the old tests failed and these passed.
- **A control that is not found was "skipped"** (M-20). `tests/ios-button-colours.mjs` pressed the tab `favourites`; the tab is
  `saved`, so `if (!visible) continue` passed over it for two days. A control a test means to press is asked for first, and
  its list holds something: an empty list has no buttons to be wrong. Red with the "Delete all" link's own colour taken out.
- **`read(n)` never says a download was short** (M-7). `http.client` raises `IncompleteRead` for `read()` and not for a read with
  a limit, so the cap added to be safe is what let 4,000 of 5,000 bytes through. Compare the length the server sent.
- **"Nothing links to it" read one kind of file** (M-9), and a script's own first lines forbade what its default did (M-8).
- **What stopped the preflight of 26 December** (23:27, 40 minutes in): six Blender renders another session had started two
  minutes before (17.6 GB) beside a game (5.8 GB). There was room when it began. Free memory at the start is not a promise for
  an hour: ask for renders and games to wait until the run has said its verdict.

**The map cleared (2026-12-31, Bill's pick B, claude.ai/artifact/ERs1Ae64k1yrY5NBtcqfF2).** Once the map had streets, what stood
over it mattered: a row of countries, ten city buttons, a small England and three lines of links covered 29% of a computer's map.
One bar, one menu and one line of links cover 14%. What the building of it taught:
- **A bigger city puts names under buttons.** Fitted to a phone's width, London grew by a third and Merseyside by four fifths,
  and `tests/map-fit.mjs` went red: Staten Island, Morgan Hill, Coventry and Wirral lay under a button at 320 wide, Gilroy at
  414 and 430. `phoneFit()` now tries the largest size first, then the same size moved, then a step smaller. Look for what a
  size change covers, not only for what it cuts off.
- **The same test called a waypoint a runway.** It asks that each flight path's runway end is on the screen, and one Bay Area
  arrival is a piece of an FAA route that ends 20 km out at sea. The rule is excused for the Bay Area alone, and only for an
  arrival that ends over 10 km from every airport; every other city's airports must still be in sight.
- **`d3` at the top level of the script** (a list built with `d3.cross`) stopped the whole page's script where the library had
  not loaded. The browser tests all load it. `tests/native-sim-render.mjs`, which opens the page as a file, was the one that saw.
- **The copy passed and the repo did not.** The new test ran first in a copy with no street pictures. In the repo its own press
  on the map opened "Not covered yet", which lay over the open More list, as it would for a visitor. The test now puts a card
  there on purpose.
- **A weak break is not a proof.** Showing the flight dots early went unseen, because the next line hid them again. The fault
  itself, dots never hidden, failed at once: 46 of them in the corner. Break the thing the check is about.
- **A code review found six faults with every test green**, because each test looked at the map once, at rest. A postcode searched
  while its city's outlines were on their way ended 2.4 km from the strip: the outlines change the fit, and only the window's
  redraw kept the middle in place. An open legend's button is at the top of its panel, so the map jumped 190 px round it and
  stayed. Turned from a tablet to a computer, the focus fell out of a chip that is no longer drawn. More stayed open, unseen,
  and took the next Escape. The bigger fit also ran at widths, and in `?tabbed=0`, where other things cover the map. A thing
  that measures the page is tried while the page is changing: loading, opened, turned, and put back.
- **Writing the check for the first of them found a seventh**, older than this work: a redraw in that same wait stopped the
  search's flight and returned before starting it again, so the map stopped at 1.18 times.
- **A press gives no focus in Safari.** A test that opened More and turned the tablet passed with the fix taken out, because in
  Chromium the focus leaving More closed it. It now lets go of the focus first.
- **The page is read by the backend's tests too.** The footer's links went onto one line, and `test_methodology_version.py` found
  the version only at a line's end; the root suite passed. After a change to `index.html`, run `backend/tests` as well as `tests`.
  It reads the link itself now, however the markup is laid out.
- **Seen on the way, and live until this ships:** "Score where I am" stood on "Flood risk" and "Air quality" on every tablet,
  because `tests/native-locate-me.mjs` measured phones and a computer only.
