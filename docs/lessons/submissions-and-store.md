# Submissions and store releases

> Moved verbatim from `CLAUDE.md` on 2026-10-17 to keep the session-start file small.
> Competitions, events, Claude Startups, App Store and Play status.
> Statements are dated as written; re-measure a number before relying on it, and when a
> rule here changes, update the one-line rule in `CLAUDE.md` too.

<!-- CLAUDE.md lines 1840-1859 (2026-10-16) -->
## Submissions

- **Amazon Nova AI Hackathon** (March 2026): Submitted, won $200 AWS credits (blog-post category). Video demo (3:10, with voiceover) complete.
- **Red Bull Basement** (submitted 2026-04-12): Awaiting shortlist decision; if invited, record 60-second pitch video. Positioning: "local friend" AI for renters with health risks.
- **Emergent Ventures / Mercatus** (submitted 2026-04-20): £45,000 ask over 9 months. Awaiting response (form promises within ~1 week). Draft at `Desktop/emergent-ventures-application.txt`.
- **AI Tinkerers London, 22 Sep 2026** (demo proposal submitted 2026-09-15): a technical demo, not a pitch - the retrieval-only `/v1/chat` grounding check catching an invented 2030 price, the two holes audit I11 found in the check, and the preflight gates; framed as "what survived from an 'AI-powered' hackathon build". Draft at `OneDrive/Desktop/ai-tinkerers-london-2026-09-22-proposal.txt`, rehearsal notes at its foot. **Rehearsed against the LIVE endpoint 2026-09-17**: `SKY_SCORE_API_KEY` (the CI key) reaches `/v1/chat`; the free-tier key is denied there. Measured, 3 runs each: of 8 leading questions **1 in 24 fired the check** (the 2030 forecast, once, on the YEAR echoed from the question) - Nova Lite declines on its own now, so a live "watch it invent a price" moment is NOT reliable; the deterministic demo is the unit tests red-then-green, and the CloudWatch tab shows today's catch. **The rehearsal found the THIRD I11 hole**: "what is the score out of 100?" -> "50 out of 100", `grounded: true`, because the answer-side equivalence stripped 50 to "5" and `score: 5.0` supplied it - "about 500,000 pounds" passed the same way. Fixed (decimals-only on both sides), proven red on exactly those two, **DEPLOYED 2026-09-17 15:51 on Bill's instruction and verified live** - the out-of-100 question now answers `grounded: false` every time (the model always computes 50, the check always refuses it: a TRUE answer discarded, which is the honest cost of a control), so it is the one leading question that fires deterministically on stage - and that finding IS the talk's thesis. Applying does not confirm a slot. **The demo ran on 22 Sep as "Sky Score: AI survived", and on 2026-10-05 AI Tinkerers selected it for its "Community Spotlights" newsletter** (tens of thousands of event attendees worldwide; due out the same day). Their stated reasons: guardrails that stop a model inventing figures in production, a hackathon build turned into a working product, and the open repository. **Published 5 Oct as issue #47, "Top AI Demos", in the "More Great Builds" section** (not the top five), to 115,000+ readers, linking skyscore.co.uk and the GitHub repo; it says the repo "ships with 58 pre-commit checks" (the talks page says 57). Speaker badge issued. The entry's edit deadline (4 Oct, 6 pm Pacific) had passed when Bill saw it. The Nova hackathon video was NOT linked: it shows the March build with the AI features since removed; the talk's own recording, uploaded unlisted, is the right video if one is added.
- **AI Pilled [Operator] #02, 23 Sep 2026** (waitlist + demo form submitted 2026-09-16): a demo-night about HOW you run with AI, not what you build - home-grown workflows only. Pitched the Sky Score build workflow: Claude Code behind a 45-blocking-check pre-commit gate, every gate proven red first, cross-session memory of past mistakes, and the hard line that it cannot deploy to production. Demo, if picked: the 16 Sep data-release morning (HPI roll, two defects, v5.2 measured before decided, the classifier refusing the deploy, a contrast failure the gates caught). Draft + rehearsal notes at `OneDrive/Desktop/ai-pilled-operator-2026-09-23-form.txt`. Event was FULL at submission; waitlist. **2026-09-17: the organiser replied** - apologised for the Monday delay, invited Sky Score to the next [builder] event, and asked whether Wednesday's demo is the product or how the company is run (the former belongs at [builder]). **Replied the same day: the latter** - the workflow - and accepted the [builder] invite as a SECOND slot for the product itself; reply at the foot of the form file. Bill's note for the operator demo: "45 checks" is a dull headline - lead with the data-release morning and the three catches; government data and AWS enter as the pipeline being run and the deploy boundary, not as subjects.
- **AI Showcase: Public Sector Edition (London AI Hub)** (questionnaire submitted 2026-09-16): public-sector angle is that every input is OGL government data - "the public sector already publishes everything Sky Score is made of; I just joined it up". Answered "growth-stage" (nearer of two boxes) and NO to focusing on AI implementation/governance. Traction stated honestly: live product, App Store, Nova prize, pilots in conversation, no paying customer; the 182 visits since March deliberately NOT quoted. Demo video: the Nova one is 3:10 against a 3:00 cap - whether a trimmed link went in is Bill's to confirm. Draft at `OneDrive/Desktop/ai-showcase-public-sector-form.txt`.
- **Deep Tech London Expo, 8 Oct 2026** - **DECLINED 2026-09-29** by the organisers (the floor is for hardware you can touch; not a verdict on the product). Original note: (drafted 2026-09-28, Bill submitting): free exhibitor table for teams that have not raised a round - Cubitt33 has raised nothing and holds no grants (the Nova prize was USD 200 of credits). The floor is hardware and hard science, so the pitch is the open government science data and the lockdown noise-map finding, in plain English; the table's hook is "type in your own postcode". **Do not write "how often planes pass" in any copy**: Sky Score scores LOUDNESS (Lden); frequency is N65, still an open item. Draft at `OneDrive/Desktop/deep-tech-london-expo-2026-10-08-form.txt`. **Print logos now exist** - `OneDrive/Desktop/sky-score-logo-bw.svg` (mark + "SKY SCORE" in Geist Bold as outlines) and `sky-score-logo-mark-bw.svg`, pure `#000`/`#fff`, transparent background, generated from `mobile/assets/logo.svg`; there was no wordmark anywhere before. In flat black the ringed mark reads as a crosshair, so a tick-free variant is worth making before anything is printed large.
- **Makerversity "Makers with a Mission"** (submitted 2026-10-01): six months' free membership (studio desk, workshops and machines, community, business-support events, a public showcase) for 20 values-driven makers a year. Pitched Sky Score as making official environmental data readable street by street, with the community work as evidence (the Earl's Court Society summary, the Breathe London introduction). Showcase idea: a "what's your street like?" postcode station that prints a street card. Six-month aims stated: Breathe London data live, five community groups using summaries (a GOAL, worded as one), a first paid pilot, a relaunch under a new name, more of England. Funding: No. Answers at `OneDrive/Desktop/makerversity-application-2026-10.txt`; the 2024 Earl's Court one-pager was the work sample. A makers' space and a digital product: the pitch leaned on community, design testing and the showcase, not the machines.
- **Luma event** (applied 2026-04-23, `luma.com/vy4bnkom`): Submitted Sky Score as the idea (3-sentence pitch). Form fields: name, email, LinkedIn, GitHub (`billkhiz-bit`), phone, cofounder status. No project-URL field on the form. Event name/theme TBC.
- **Claude Startups (Anthropic) - ACCEPTED 2026-10-07**, on the company address (`bilalkhizar@skyscore.co.uk`, not the personal account Claude Code has run under). Benefits: a year of Claude Team free for up to five Premium seats ("if you're new to Team"; set a reminder for ~Sep 2027 before billing), USD 1,000 API credits (up to USD 100K more via a partner VC), the Startup Stack (credits/discounts with Linear, ElevenLabs, Granola, ClickHouse and others), and office hours with Anthropic's Applied AI team. **Not yet decided:** moving daily Claude Code use to the Team account (local memory and CLAUDE.md move with the laptop; claude.ai chats and artifacts, e.g. the LGM deck, do not), and whether `/v1/chat` should use the API credits instead of Bedrock Nova (a product decision: Anthropic would be a NEW SUBPROCESSOR in `SUBPROCESSORS.md` and `privacy.html`, and the data-residency notes change). Best office-hours topic: the `/v1/chat` grounding check.

Related separate project (not in this repo): **LedgerAgent** is a semi-finalist in the AWS 10,000 AIdeas Competition.

## Store Releases

- **iOS — v1.0.21 (mobile redesign) LIVE on the GB App Store.** <https://apps.apple.com/gb/app/sky-score/id6768118116> (App Store ID `6768118116`). Build 21 / version `1.0.21` — the native-only mobile redesign (web/native split; built via Codemagic from commit `4af9bc5`, iPhone-only to sidestep iPad review) — was submitted 2026-05-29 and subsequently approved; the public listing showed v1.0.21 (updated 1 Jun 2026, 1 rating at 5.0) per the 2026-07-19 store-listing audit. Screenshots at 1242×2688 (`store-screenshots/`); "What's New" in `mobile/fastlane/metadata/ios/en-GB/release_notes.txt`. Verify live anytime via `curl "https://itunes.apple.com/lookup?bundleId=uk.co.skyscore.app&country=gb"`. **The site footer links the listing since 2026-07-23** (trust-fix bundle, `appstore-footer-click` GoatCounter event).
- **Android — pending.** AAB stale relative to master; rebuild via `npm run build:android` (now fixed for Windows — uses `gradlew.bat`; needs `JAVA_HOME` = Android Studio JBR + `SKY_SCORE_KEYSTORE_PATH`/`SKY_SCORE_KEYSTORE_PASSWORD` env vars, password in Bitwarden) to carry the iPad fix + mobile redesign, then resume the Play Console flow in `HANDOFF_2026_05_16_play_submission.md`.

## Score where I am reaches the website, and the 4.2 notes shrink (2026-12-07)

- **An AI Jam suggestion ("toggle live location") became the web button** (Bill's pick A of
  claude.ai/artifact/F2Sdy52NPMeG9MWFrTPD3q: the app's own button in the app's place). One handler, `setupLocateMe()`: the
  Capacitor plugin in the app, `navigator.geolocation` on the web, the button shown only once its handler is bound and only
  where the browser offers geolocation. CloudFront already sent `geolocation=(self)` (OPERATIONS s3.2, chosen in September for
  the PWA), so no header change. Privacy s2b and s6 name the website; a /changes notice dated 7 December 2026.
- **The mock-up measured the phone against the SCREEN, not the map**: it said the app's spot would cover Layers on the web, so
  it drew the button raised. `.map-controls` is placed inside `#map-container`, which ends above the 56 px tab bar: measured
  properly, the app's spot already stands about 22 px above Layers at 390 x 844.
- **Then preflight's responsive audit found two places my own test had not looked** (8 of 142 combinations): with the
  Layers popover open the button sat under it (every phone size), and on a phone on its side (568x320) under the search
  card (no room above Layers: the card ends at y 138, Layers starts at 158). Two CSS rules: the button steps aside
  (`visibility: hidden`, via `:has()` on the trigger's `aria-expanded`) while Layers is open, and on a very short screen
  (`max-height: 373px`) it stands beside Layers on its row. The app gets both too. `tests/native-locate-me.mjs` now holds
  568x320, 844x390 and the step-aside (each mutant red on its own rule); on its file:// page the trigger's click is never
  bound (no map data), so it SETS `aria-expanded` and leaves the real click to `tests/responsive.mjs`.
- **The first short-screen rule was `max-height: 500px`, too wide**: the next preflight's `outside-coverage.mjs` failed
  once in landscape (844x390, "NOTHING SHOWN"). It did not fail again in 18 runs alone, and the probe's centre points were
  not under the button, so that red was most likely load; but measuring it showed the button, beside Layers, over the right
  of a result message's first line, where its usual spot is clear. Its usual top is the height less 232 px, clear of the
  search card from 370 px tall, so only screens under 374 move.
- **The iOS review notes claimed two app-only features that were not**: the button "shown only in the app" (untrue once the
  web ships) and "tabs and the map as the background, used only in the native app" (untrue since 27 Aug, when the tabbed
  layout became the web's default: it is `.is-tabbed`; only a footer and the insets are `.is-native`). Bill chose to ship now
  and reword (2026-12-07): section 2 now claims the phone's own location service (When In Use, kept between visits), the
  splash and the status bar. That is a thin 4.2 case. A native feature the website cannot have would strengthen it:
  `window.shareScore` (the OS share sheet) exists and nothing calls it.
- **Proof**: `tests/native-locate-me.mjs`, every ending in the app and on the web. Master's page times out at the first web
  case (the button never shows on the web); a gate without the geolocation test reds "stays hidden"; the button dropped
  onto Layers reds both portrait phones.

## iOS 1.0.22: the store text, the review notes and Score where I am (2026-11-26)

- **The prep was wrong about location.** On 25 Nov it said neither May's build nor today's read location, and advised
  removing Precise Location from App Privacy. Both do: index.html's native-only `#locate-me` (behind
  `isNativePlatform()`, so it never runs on the website) calls `@capacitor/geolocation`, then postcodes.io. Found on
  26 Nov by searching the code the app runs (`getCurrentPosition`) in master and in May's `4af9bc5`. App Privacy keeps
  Precise Location (App Functionality, not linked, not tracking); Product Interaction goes (the app's origin is
  `capacitor://localhost`, which `js/count.mjs` skips); Email Address is added (the map's score-update form).
- **The review notes were untrue** and no gate read them: a native share sheet (`window.shareScore` exists, nothing calls
  it), "no email collection", "anonymous analytics via GoatCounter", the data "under the Open Government Licence",
  "livability". Rewritten (Bill's yes): Score where I am, the app-only layout, splash and status bar for 4.2; examples a
  reviewer can search (TW4 6EX, Hounslow, Palo Alto; not "Kew", which the map's list has as Kew Gardens, Queens).
- **The location purpose strings said "never stored or shared"** (codemagic.yaml's PlistBuddy lines), though the point goes
  to postcodes.io. Now: read only on the tap, looked up with postcodes.io, not stored.
- **Score where I am failed silently**: no UK postcode (anywhere a US reviewer stands), a refused permission, a postcodes.io
  error: the button went back to itself, the reason only in the console. Every ending is now said (`LOCATE_SAID`) in the
  search hint and the screen-reader status; a postcodes.io error is a failure, not "no postcode here" (it answers JSON
  either way, so `r.ok` is checked); busy is `aria-disabled` (audit M-11). `tests/native-locate-me.mjs`: 21 checks, 9
  red on master's page.
- **Adding the store text to the wording gate held nothing at first**: May's listing passed every existing rule. Its faults
  were coverage ("any UK postcode"), the US spelling and claims no pattern covered. Three rules now, each proven red on
  May's text and listed in `DEFECTS`: the description says THE coverage sentence (`COVERAGE` from test_llms_txt), no
  store text says any/every/all UK postcodes or "anywhere in the UK", and "livab(le|ility)" is refused everywhere.
- The three length-limited fields (subtitle 30/30, keywords 99/100, promotional text) are written without a trailing
  newline, safe whether or not fastlane trims. Dependabot's Capacitor 7.6.9 PRs (#17, #19) were closed: master already
  held 7.6.9 in package.json and the lock file.

## iOS 1.0.22: the app's bundle had no fonts and no planes (2026-12-14)

- To make 1.0.22's new screenshots (Bill's pick A on claude.ai/artifact/3uC9rJk2XZxAYXaUyBGcms: May's three showed two
  cities, advice and a plane height, and `skip_screenshots: true` would have kept them), the bundle was RENDERED as
  Codemagic builds it: `copy-web.mjs` in a fresh `git clone --depth 1` of master, served from its root (the WebView's
  `capacitor://localhost/` is the bundle and nothing else), a `window.Capacitor` stand-in so the page takes the app's
  layout, Chromium at 440 x 956.
- Two gaps no gate had seen. FONTS: `/fonts/fonts.css`, `inter.woff2` and `jetbrains-mono.woff2` were 404s. The fonts
  moved onto the site on 2026-08-05 and `copy-web.mjs` never copied `fonts/`, so no app build had them (May's app
  loaded Google Fonts); the page fell back to plain `monospace`. PLANES: `data/planes/` (915 files, 16 MB) and
  `data/planes-layer/` are gitignored, so Codemagic's clone has none, and `copy-web.mjs` copies only top-level data
  files anyway; underflight.app sends no CORS header on `/data/`, so the app cannot read them from the site either.
  The page hid the planes without an error (headline, pill, tile, layer), while What's New, the description, the
  promotional text and the review notes all promised them.
- Bill's pick A: 1.0.22 ships WITHOUT the planes. `copy-web.mjs` copies `fonts/` (required: FATAL if missing) and
  `favicon.ico`; the planes left every store text (the keyword "planes" stays: the app shows flight routes). The app
  gets them when it reads `/data/` from the site, the bundle as fallback, which needs a CloudFront CORS header first
  (Bill's to publish).
- `tests/test_app_bundle.py` runs the REAL script into a new folder (`COPY_WEB_OUT`, refused if it exists: the script
  empties its output) and asks for `SHELL_ASSETS`, every same-origin `<link>`/`<script>`/module import in index.html
  and every `url()` in fonts.css. Proven red on master's script (the three fonts and the favicon) and on a mutant
  without `icons/` (four icons named). Files the page fetches as it runs and can do without (the planes) are not its
  business.
- This clone hides such gaps: its gitignored data is on disk, so a bundle built HERE can hold what Codemagic's
  cannot. Check an app build from a fresh clone.
- `tests/stub-live-api.mjs` answers TW9 3PZ with a canned record (no ward, 2024 air): right for layout gates, wrong
  for screenshots, where "TW9 3PZ · , Richmond upon Thames" looked like a bug. The map sends no API key, so a
  screenshot run can use the live API.

## iOS 1.0.22 is layout D: checked under the notch (2026-12-14)

- Phone layout D went live on /map/ (`1e75907c`) the same day, so a build from master carries it. Bill's pick (a):
  1.0.22 IS the layout-D release (not a later 1.0.23). D is the web's layout for any screen under 540 px wide, so the
  question was only whether it holds inside the app's view, under the notch and above the home bar.
- **The app's page starts BELOW the status bar.** `capacitor.config.ts` sets `StatusBar.overlaysWebView: false`, and
  @capacitor/status-bar 7.0.6's `resizeWebView()` then sets the web view's `origin.y` to the bar's height. So the page
  is the screen less the status bar: its top safe-area inset is 0 (or 5 pt where the bar is 54 and the safe area 59),
  its bottom inset the home bar's 34. D's only safe-area rule (the city menu's `max-height`) and the sidebar's
  `padding-top: env(safe-area-inset-top)` therefore read almost nothing at the top. Read the plugin's Swift before
  assuming an inset: the config option, not the meta viewport's `viewport-fit=cover`, decides where the page starts.
- **How to simulate it**: Chromium's own `Emulation.setSafeAreaInsetsOverride` over CDP
  (`ctx.newCDPSession(page)`, then `{ insets: { top, bottom, left, right } }`), which works in Playwright's Chromium
  145; checked through the computed `env()` padding, so every `env(safe-area-inset-*)` in the page reads it. Plus
  the `window.Capacitor` stand-in in an init script (`isNativePlatform: () => true`, `getPlatform: () => 'ios'`), which
  gives the page its app classes (`is-native`, `is-tabbed`), and the bundle built from a FRESH clone (above).
- The check: 150 of 150 at 440x894 (16 Pro Max, insets 0/34), 393x798 (16 / 15 Pro, 5/34), 375x762 (13 mini, 0/34),
  375x647 (SE, 0/0), and a worst case of 440x956 with the page UNDER the status bar (62/34). Each: the bar at the
  safe area, the strip and its pin, the card, the end of the answer above the tab bar, the tab labels clear of the
  home bar, the city menu, the whole map and back, Rankings, Saved, every control pressable at its centre
  (`elementFromPoint`), no page errors. Nothing to fix. The bundle's only 404s were the expected ones: `/map/index.html`
  (sw.js's deliberate `cache.add(MAP_SHELL).catch()`), the planes files (not in the app) and the stray
  `/${BADGE_BASE}` request (found 2026-12-15: Chromium's preload scanner reading the inline script as markup; see
  `docs/lessons/architecture.md`, "No fetchable tag text in an inline script").
- **Under D the answer scrolls in `#tab-analysis`, not `#sidebar`** (as `tests/phone-layout-d.mjs` reads it). The
  first run scrolled `#sidebar` and failed 10 "end of answer" checks on every device: a probe's fault, not D's.
- **App Store screenshots at 6.9 inches are 1320x2868**: the web view's 440x894 at 3x (1320x2682) under a 62 pt
  status bar drawn at 3x (186 px) in the app's own `StatusBar.backgroundColor` (#fafaf9), 9:41 and full bars, as a
  device's screenshot shows it (never the Dynamic Island). The raw shot is placed one image pixel per device pixel:
  no resampling, so it is pixel-identical below the bar. Upload by hand: the `screenshots_only` lane ADDS
  screenshots (no `overwrite_screenshots`), so May's three are deleted first.
- The store text moved with it (`45b26b9e`): "each figure, which opens with a tap" for "tiles" (D shows rows
  upright, tiles only sideways), and What's New names the new layout.
- The scripts (notch check, screenshots, status bar, the review notes' path) are kept outside the repo, with a
  README, in Bill's marketing folder beside the screenshots (`app-store-1.0.22-d-scripts`): they read Playwright from
  this clone's `node_modules`.

## Build 22 failed, and the obvious fix would have shipped an app that does not open (2026-12-24)

- Codemagic's first build since May stopped at "Build .ipa" after ten seconds, exit 65. Its page showed no reason; the
  artefacts zip's `App.log` did, ten times over, once per target: "The iOS deployment target ... is set to 14.0, but the
  range of supported deployment target versions is 15.0 to 27.2.x". `xcode: latest` had moved to 27.2 since May, and
  Capacitor 7 writes iOS 14.0 into the app's project and every pod's.
- **Raising the number to 15 was what another Capacitor project did, and alone it was a trap.** Apple's UIKit notes: apps
  built with the latest SDK must use the scene-based life cycle "or they fail to launch" (TN3187 says the same). The
  project Capacitor 7 generates has an AppDelegate with a window, no scene manifest and no scene delegate; Capacitor
  added scenes in 8.5 (July 2026). So the app would have built, signed, uploaded and then not opened. This is read from
  Apple's and Capacitor's pages, not seen: nobody has run it. When a tool moves a major version, read what its SDK
  newly REQUIRES, not only the line it printed.
- The fix: `xcode: "26.6"` (quoted: YAML reads 26.6 as a number), the newest Xcode before 27, and a step after `pod
  install` that raises every target under 15 to 15.0. No iPhone is lost: every one that runs iOS 14 also runs iOS 15.
  `tests/test_ios_build_settings.py` runs the step's own script on projects it writes, and refuses Xcode 27 while the
  lock file's Capacitor is below 8.5; six faults, each red, build 22's own file among them.
- **What it leaves**: Apple requires the iOS 27 SDK from April 2027 (developer.apple.com/ios/submit), and Capacitor 7's
  support ended on 8 December 2026. The move to 8.5 or later must land before then.
- A failed build uses up its number, so the release named 1.0.22 in these notes takes the next one. The review notes no
  longer name a version.
- **App Privacy has no draft for an app on sale**: its form ends in Publish, live at once, and asks for answers true of
  the version people can download now. It is changed when the new version is released, not while it is prepared.
- Apple had two agreements waiting, the second shown only after the first was accepted. While the first stood unaccepted
  the API key was refused everything (403, "A required agreement is missing or has expired").

## Seeing the app launch without a phone: the simulator check (2026-12-25)

- Build 23 was at Apple and nobody could say it opened: nothing on Windows runs an iPhone app, and the wrong Xcode builds
  one that does not launch (above). `codemagic.yaml`'s second workflow, `ios-simulator-check`, builds the same app for the
  simulator on Codemagic's Mac and opens it. Started by hand on a branch; Bill's yes each time, for the free minutes.
- **It cannot upload**: no `asc` group (so none of Apple's keys), no signing, no publishing. **It is the app we ship**: its
  steps up to the build ARE the release's, by YAML alias. `tests/test_ios_build_settings.py` holds both, red on five faults
  (the key group added, publishing added, another Xcode, a step dropped, a step retyped).
- `mobile/simulator/check.sh` fails if the app is not running after it opened, after it opened again, or left a crash
  report naming it. `simctl` cannot tap, so `add-press.mjs` puts one press (a search, Rankings, Score where I am) into a
  COPY of the built app; the first two openings use the app untouched. The rest is READ FROM THE PICTURES, by a person:
  the answer, iOS's own location box and our words in it.
- **What the first run taught it** (25 December, build 23's code: it opened, searched, ranked and located). It PASSED a page
  still white after 15 seconds, because the app was running; only looking at the pictures showed it. So each opening is now
  photographed about once a second, `drew.py` says between which two pictures the page drew, and a page that never draws
  fails the run (a blank screen's PNG is under 90 KB, a drawn one's over 350). It had two phones starting at once, so the
  large one now opens with the Mac to itself; even so its seconds are a shared Mac's, never a phone's. And the picture of
  iOS's location box was taken at 12 seconds, when our button had only just been pressed: that step waits 30.
- **What the second run taught it** (26 December, build 24's code and the links fix). It failed on its own clock: the second
  phone took 20 seconds to open at all beside the first, so its page had 5 left and was called blank. One phone runs at a
  time now, and the seconds count from the first picture. iOS's location box outlives the app that asked, and an app under
  it opens no link, so it had covered Privacy's picture: Privacy is pressed first and the box comes last.
- **"Is Safari open?" is not "did the link open it?"** (audit M-2, 26 December). The Privacy step passed if Safari was
  running, so one already open would have answered for a dead link. It is shut first and seen to be shut. Tried on
  stand-ins with a dead link: the script before said ok, this one fails. My first trial of that proved nothing: the
  stand-in's own runner read its script from the environment, so all five runs were the old one.
- **What it cannot say**: anything about iOS 27 (Codemagic's Xcode 26.6 machine has iOS 26.5 simulators only, and its
  Xcode 27 machine would build a different app), or a real phone's camera cut-out, signal, location accuracy or touch.
- Try such a script on this PC first: a stand-in `xcrun` on the PATH (its "app" a live process, a dead one, a crash report
  written, a page that stays blank) ran every line of `check.sh` in about a minute, and the three presses ran in
  Playwright's WebKit on the app's bundle.

## In the app, a link to the site must say the site's address (2026-12-25)

- Capacitor's `Router` answers any address with no file extension with the app's own `index.html` ("a SPA route"; the same
  in 7.6.4 and 7.6.9, read in the source). The site's other pages are not in the bundle, so in the app Privacy, Terms, How
  it works, the area pages and the planes pages each started the map again: no error, no blank page, nothing a test of the
  WEBSITE could see. Apple's guideline 5.1.1 wants the privacy policy reachable inside the app. Found while checking what
  the store text claims, by asking where the app's links to `/planes-overhead/` go.
- `setupNativeFeatures()` gives such a link `https://underflight.app` as it is pressed (one listener on capture, so links a
  search draws later are covered), and Capacitor hands an address that is not its own to the phone's browser. The name at
  the top stays the app's way home. The website is untouched. `tests/native-links.mjs` presses every one, red on the page
  before; the simulator check presses Privacy on iOS itself, where the picture must show the browser.
- The store text was checked against the app the same day: it left environment out of the score and Commuter and Later life
  out of the profiles, and credited adsb.lol for plane counts the app does not hold (Bill's yes to the three corrections).

## A build is uploaded, never sent to review (2026-12-25)

- Build 24 was asked for as "TestFlight only". Codemagic finished it "with post-processing failed": `codemagic.yaml` said
  `submit_to_testflight: true`, which reads like the upload and is not. The upload is what `app_store_connect` does by
  itself; that line sends the build to Apple's BETA REVIEW, for testers outside the team (Codemagic's docs: "Whether or not
  to submit the uploaded build to TestFlight beta review", false unless set). It had tried on every build since May and
  failed only because Apple wants a Feedback Email we never filled in: filling in that one field would have sent the next
  build to Apple with nobody asking. A note of 14 May had called the failure one to ignore.
- It is `false` now, and `tests/test_ios_build_settings.py` holds the whole `publishing:` block to the upload and its key,
  so another way of sending a build on (`beta_groups`, `submit_to_app_store`) is refused too. Our own testers need no
  review: a build shows in TestFlight once its encryption question is answered and it is added to the internal group.
