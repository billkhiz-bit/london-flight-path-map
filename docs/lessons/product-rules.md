# Product rules: scale direction, branding, the map's streets

> Moved verbatim from `CLAUDE.md` on 2026-10-17 to keep the session-start file small.
> Scores rise and measurements rise; branding; why there was no street basemap, and why there is one now.
> Statements are dated as written; re-measure a number before relying on it, and when a
> rule here changes, update the one-line rule in `CLAUDE.md` too.

<!-- CLAUDE.md lines 1057-1115 (2026-10-16) -->
## Scale direction — do NOT "fix" the apparent site/extension disagreement

**Scores rise, measurements rise, and the label names which.** See `METHODOLOGY.md` §11.0.

- **Scores** (0–10 components) run **higher = better** and are labelled with the *good* thing: `Quiet Skies`, `Affordability`, `Liveability`. Site score panel and `/v1/score`.
- **Measurements** run **higher = worse** and are labelled with the *bad* thing: `Road noise 49.5 dB Lden`, `Aircraft noise 2/10 noise`. `/v1/environment` and the extension's Environment section.

So the same postcode reads **`Quiet Skies 8/10` on the site** and **`Aircraft noise 2/10` in the extension**. That is one value under two labels, *not* a divergence: `/v1/environment` returns `aircraftQuietEstimated: 8` and the extension shows `10 − 8`, asserted against the live endpoint in `tests/extension-e2e.mjs` (on an **asymmetric** value — SW5 scores 5, which inverts to itself and cannot detect a missing transform).

The rule is not "noise always goes up" — it is that direction must agree with whatever the number sits *beside*. Until 2026-08-08 the extension rendered a quiet score under a "noise" label, so the longest bar in the section marked the quietest row. Harmonising the two surfaces reintroduces that defect in one direction or the other.

## Branding

Always "Underflight" in all public-facing files and UI text, since 9 December 2026 ("Sky Score" before; "London
Flight Path Map" before that, refused by `test_the_old_name_is_gone`). The reason for the change never goes in this
public repo, comments included.

### The switch (9 December 2026)

One reviewed step, `scripts/brand_switch.py`, typed the new name and address in on the day: CHANGE what a visitor
reads, KEEP internal ids (the app ID, plan names, file and cache names), WAIT on others (email addresses, LinkedIn,
Calendly, the App Store), LEAVE the record. Then the builders, the PDFs and the pictures were rebuilt, and one
CloudFront function forwards every other name to the same page in one 301 (`FORWARD_HOSTS`, never `/.well-known/`).

What the first preflight caught, all in text the swap never saw as the name:
- the name URL-ENCODED (`Sky%20Score` in /api/'s mailto subject: its click counter fell back to "other") and the
  domain REGEX-ESCAPED (`skyscore\.co\.uk` in `tests/street-report.mjs`);
- "N Sky Score" swapped to "N Underflight" in a test, where the page rightly says "N Underflight score";
- a longer name moved a layout: "Underflight" is two letters longer, and at 681 px /pricing's and /api/'s seven bar
  links wrapped under it (629 px needed, 627 there). Link padding 7 to 6 px in their 760 px rule.

What it caught only after: a blanket text swap rewrites FACTS in comments and runbooks. Every "the SES identity
skyscore.co.uk is verified" became "underflight.app is verified", and `check_aws_permissions.py`'s `SES_IDENTITY`
became a domain with no identity, so its readiness probe would have reported the sign-up email unset. Email stays on
the old domain until a mailbox on the new one has a history: a line about SES, DKIM, SPF or a mailbox is a by-hand
line, never a swap.

**Mail on its own ending (Bill, 2026-12-09).** The mailbox goes on underflight.co.uk while the site stays on
underflight.app: .co.uk is the ending UK councils and buyers know, it already forwards to the site page for page, and
its email records are separate from that forwarding. The same evening showed the switch could not move the addresses
later: `--emails` sent them to the web address, and a second full run over the switched repo rewrote what the switch
kept on purpose (the strip read "Underflight is now Underflight", `alternateName` became "Underflight", and the old
host left the forwarding list). So `brand_switch.py --emails-only <mail domain>` moves the addresses ALONE (60 in 32
files on 9 Dec, the legal pages' 12 lines listed for a by-hand edit with their notice), and its report names what
comes before it (the domain verified in SES, with weeks of real mail) and after (`SES_IDENTITY`, a backend deploy
passing `SignupSenderAddress` explicitly). `tests/test_brand_switch.py` holds it, red on each of three mutants.

And the one no text swap can reach: a published PDF made from a script. The Norwich sample area summary on
/reports/ was made on 6 Oct and still said "Compiled with Sky Score (skyscore.co.uk)"; the script had been switched,
its output had not. `test_the_former_name_only_where_the_rename_is_explained` reads what is SHOWN on every uploaded
page, PDF, module and JSON (the wording gate's reader), so it saw it the day it was written. Gate the old name on
the shown text, never on the source.

### Saying "formerly" (Bill's pick B, 2026-12-09)

Five places may show the old name, each with its reason in `FORMER_NAME_ALLOWED`: the terms and privacy entity
lines ("Underflight (formerly Sky Score) is a trading name of ..."), the /changes notice (`#renamed`), and two on
the front page only: a strip above the top bar until 9 March 2027, linking the notice, and the old name as the
Organization's `alternateName` in its JSON-LD until 7 June 2027, so a search for the old name still finds the site.
The mock-ups were a line under the heading (A), the strip (B) and a footer line (C):
claude.ai/artifact/CVtV4V6grH6ZWiL4AppgQd. The strip is an `aside` landmark AFTER the skip link (axe's "region"
rule refuses text outside landmarks; the skip link stays the first Tab stop), in the page's own tint, `--dark` text.

Each temporary piece has its last day in code, never in a reminder: `tests/test_rename_transition.py` is red the
day after while the piece is still there (the strip, `alternateName`, and the old host in `FORWARD_HOSTS` against
`OLD_HOST_FORWARD_UNTIL` in `install_cloudfront_index_rewrite.py`), and its own test moves `today()` to prove each
date bites. Forwarding longer is a decision, not a default.

The strip met two earlier rules on its first preflight, both red:
- **The first "Underflight" on a page links home** (`test_brand_links_home.py`, Bill 2026-10-19). The strip's sentence
  names the brand before the bar's brand link. It is declared in that test's `SENTENCES` with its reason (the brand
  link follows straight after), never a looser rule; the test refuses an entry no page still has.
- **The news sign-up's button sits in the first screen at 1366 x 900** (`tests/news-signup.mjs`, Bill's v6 of
  2026-11-22). The strip's 37 px put it 21 px past the fold while the consultation's "New" pill (gone after 22 Dec 2026,
  forced by `build_planes_pages.py --check`) is also above the heading. Until then the test takes off the strip's own
  height and nothing else, so the page without the strip must still fit; from 23 Dec the plain rule holds. Shrinking
  the strip or the bar to fit was measured (21 px needs the bar's padding nearly gone) and not done.

## Do NOT add Co-Authored-By lines to git commits

## The map has streets (Bill's yes, 2026-12-31), and what had to be true first

Bill, on the full map: "we don't use an official map, just outlines"; then "Yes, build both on a separate branch". His
pick was C of claude.ai/artifact/J6y9VqTx3QEkGztYdmqmRh: main roads, rail, parks, water and names zoomed out, every
street zoomed in. It reverses the decision below, whose reasons were answered one by one, never waved away:

| The reason not to (2026-08-30) | What the build does |
|---|---|
| A third party at the centre of the product, a wider CSP | Ordnance Survey's open data, drawn once by `scripts/build_streets.py` and served from our own site: no key, no new host, `img-src` unchanged, and nobody else learns where a visitor looks |
| Losing offline | The outlines are still the map. With no pictures (offline, the app, New York, a missing file) nothing changes, closest zoom included: `tests/failure-path.mjs` and `tests/streets.mjs` |
| A fee per load | None: the files are ours |
| Permanent attribution | One line, "Contains OS data (c) Crown copyright and database right 2026": the links under the map, a phone's legend, How it works |
| "Street detail implies a precision we do not have" | Noise, air and planes are now given for one postcode, which was not so in August. The noise legend says the streets do not make its colours more exact |

How it is made, and what was learned:
- **One set of squares, solid, under everything.** Clear pictures over the council fill were measured first and weighed
  two to three times as much (40 KB a street square against 17). Solid ones need the council shapes above them to go
  clear, which they do only once a picture has loaded (`.has-streets`).
- **A folder is both editions and a style** (`streets/2026-11_2026-10-1/`: roads, parks, drawing), so a browser may keep a
  square for a year. Any change to the drawing raises `STYLE`. `index.json` names the folder and is never kept. The first
  name held the roads' edition alone: new parks would have gone out under addresses browsers already held.
- **The noise colours multiply over the ground.** The first parks were greener, and DEFRA's 50 to 55 dB over a wood read as
  55 to 60. `tests/test_build_streets.py` holds each band from 55 to 74 dB to its own colour over parks, woods, shores and
  buildings, with the page's own filter and blend. Over water the lowest bands still drift: nobody lives there.
- **The sea is an absence in the files**, which stop at the 10 km squares that hold anything. Those squares are drawn as
  water by asking each SHAPE whether it is there: asking the box round it left a pale strip across the Thames estuary (the
  sixth "a bounding box is not containment"). Man, Ireland and France are left blank by name, never drawn as sea.
- **Names are live text**, thinned at build time from the closest level outwards, so a name on show never meets another. The
  page drops one that would lie under a button, a council label or the pin.
- **Closer than 8 times, sizes hold** (`heldWidth()`, `data-hold`, `holdSizes()`): an outline drawn in map units was 20 px
  wide at 8. A new line, mark or label on the map takes one of the two, or it grows with the zoom.
- **Going closer made old, small faults large** (the independent review before the first commit, 2026-12-31; seven found,
  each now held by `tests/streets.mjs` and proven red without its fix). The zoom's transform is in pixels times the zoom, so
  whatever moved the projection by a few pixels moved a street-level view by kilometres: a browser bar, a turned phone, a
  look at Rankings, a window dragged. A redraw now puts back the ground that was in the middle; above 8 times it keeps the
  distance on the ground, not the multiple. Opening a council brought its CENTRE into view, so a press on Kew showed
  Petersham: the place pressed is what is kept in sight. Two of the new checks were green on the faulty page at first:
  closing an answer leaves the fit it had, by chance the very fit the shorter screen takes, so the order they ran in hid it.
- **A picture that stops coming is not a picture that never came.** With no index the outlines had always stayed; with
  streets up and the network then lost, the councils stayed clear over nothing. The last failure now gives the outlines
  back, the next movement asks again, and a lost `index.json` is asked for again too.

## The map says what we cover (Bill's yes to C, 2026-12-31)

Bill, trying the streets: "I feel we need to outline better where the map covers and where it doesn't". With streets
everywhere, Epsom looked as covered as Ewell, and a press there did nothing. His pick was C of
claude.ai/artifact/9YPsWzFmLYu8r7kxcw3oXY: the streets outside our councils fade, one black line runs round what we cover, the
legend explains both, and a press outside says "Not covered yet" with a link to `/area/`.

- **It is all 13 UK city regions we score, on every city's map**, Cardiff, Nottingham and Norwich too: from Manchester,
  Liverpool and Huddersfield are not faded. `build_streets.py covered_shape()` makes it from `data/*-boroughs.json` into
  `covered.json`, in the streets folder. **A changed council outline, or a new city, needs `STYLE` raised and `--write`**
  (`--check` reds until then): a browser keeps the old file for a year.
- **An edge two councils share is inside; so is a river with ours on both banks.** The first drawing ran the line up both
  sides of the Thames. Only water is closed (OS's own water and foreshore), never a strip of land, and every point is a
  council outline's own. An uncovered hole over 1 km2 inside a city stops the build. Measured against 519,597 live postcodes we
  cover: 4 fall outside (4, 4, 9 and 213 m), and 14 we do not cover fall inside, none by more than 9 m.
- **The fade lies UNDER the noise colours**, unlike the mock-up's. DEFRA maps noise past our councils too, and a paler colour
  there would read as a quieter place.
- **No file, no claim.** `covers()` answers null until the line is drawn, and only a plain false opens the card. New York,
  the app and a lost `covered.json` show no line, no key and no card.
- **One path a ring.** As one long path of 17,000 points a slowed phone took 33 to 50 ms a frame at street level, against 17
  without it; a browser leaves out whole shapes that are off the screen, never part of one.
- **It was nearly never sent.** `streets-deploy` names the kinds of file it uploads, and `covered.json` was a new kind: the map
  would have shown no line and, by the rule above, said nothing. `tests/test_build_streets.py` now reads the kinds out of the
  builder and asks the Makefile for each, and the drift check compares the live file.
- **A city chosen while the last one's files are on their way** (found by `borough-score-parity.mjs`, which changes city
  faster than a hand does): the map is emptied before the new city draws, so names and the line landing then had nothing to
  stand on, and the page threw. `paint()` now asks whether its own city is still the one on the map. The test makes the wait
  between the two long enough to see; on the real clock it passed with the fault in.
- **The card stands over nothing, and never denies a council** (found by `responsive.mjs` in the full preflight). It opened
  beside the press as the planes card does, keeping clear of the phone's search box alone. That was enough for a card about
  central London; "Not covered yet" opens at the map's edges, where the controls are, and at 1280x800, 337 of 598 presses put
  it over a button. `placeCard()` now measures everything standing on the map and takes the nearest clear place, never the
  place pressed. At 901 px wide one spot is free, so the card is always there, up to 494 px from the press. The test's own
  press was a script's, with no position (0, 0), and the card called the City of London uncovered while opening it: a press ON
  a council is now inside, whatever its position says. `tests/streets.mjs` `cardKeepsClear()` presses the whole map.

## A search comes in to the streets (Bill, 2026-12-31)

Bill, trying C: "it looks good - can we focus on the map when someone types in a postcode". A search had stopped at 2 times
the city, 42 m a pixel in London: right when there was nothing to see closer, and half of west London once there was.

- **The target is a distance on the ground, `SEARCH_CLOSE`, not a multiple.** The same 6 m a pixel is 14 times on a desktop,
  37 on an upright phone and 74 on a small phone on its side. Chosen from pictures of TW9 3PZ at 12, 6 and 4: at 12 the streets
  are faint; at 4 the flight path beside the postcode leaves the picture. A whole district, or a place by name, gets twice
  the ground: it is wider, and its pin is only its centre.
- **Without streets it stays at 2 times** (New York, the Bay Area, the app, offline): closer there is an empty outline.
- **What comes next must not be lost off the edge.** A council chosen by name after a search is shown whole. That happens only
  from the distance a search stops at: the first version did it from any close view and so undid the visitor's own zoom, which
  `tests/sideways-answer.mjs` has held since 2026-12-10. The next city always starts whole, which also mends an older fault:
  a London postcode open on a phone, then Leicester, and Leicester opened under the top bar.
- **An answer opened by a link can land before the streets.** They bring it close when they come, unless the visitor has moved
  the map by then.
- **A flight that takes time is a state of its own** (the independent review, 2026-12-31: seven faults, with every check
  green). `tests/streets.mjs` ran with reduced motion, where a flight lasts one frame, so nothing could happen during one. On
  a phone the card lands and the map is drawn again while it is still moving: Camden, typed after a postcode, stopped at 24
  times with its outline out of sight; a phone turned in mid-flight stayed at 1.2 times; on its side, the next city's
  postcode was off the map. The rule now: **a flight on its way is flown again on any redraw** (`flyingTo`, read before the
  interrupt that clears it) and never stops half way because the pin happens to be in view; and **a council's answer ends the
  search before it once** (`endSearchView()`), rather than each redraw judging from a zoom that is nobody's. The tests have
  motion on (`onItsWay()`), with flights three times as long where the moment matters: three of them were green on the faulty
  page until then.
- **The chosen council's orange glow goes when the map is close.** It marked one council among many; at street level it covers
  the screen, over the noise colours, in a colour the legend does not name.

## There was NO basemap until then, and that was a decision (evaluated 2026-08-30)

The map is `d3.geoMercator` + `geoPath` over our own GeoJSON. **No tiles, no map
API, no key, no per-load cost.** The handful of "basemap" mentions in
`index.html` are comments about the grey background, not a tile layer.

`design/map-basemap.html` toggles the same borough data between that vector
ground and an OpenStreetMap raster basemap, so the trade can be seen rather than
argued. Adding a street basemap would mean: a third-party runtime dependency at
the centre of the product, widening the CSP `img-src`, **losing offline** (tiles
cannot be `cache.addAll`'d, and `tests/failure-path.mjs` asserts an offline
launch), permanent provider attribution, and per-load billing if it is Google.
The product argument is separate and stronger: **street detail implies a
precision we do not have**, since every figure published is borough-level.

**2026-10-03: there is a street-map TRIAL, on the front page only (`/preview/` until 2026-10-06, `/` since), and the decision
above still stands for the live map.** Bill asked to trial Ordnance Survey's
maps (Geovation's suggestion, costed in ROADMAP at GBP 0 in tiles). The preview
is where it can be judged without touching the two objections: it is not in the
app shell, so offline launch is not at stake, and its answers are postcode-level
with a pin. `drawStreets()` in `preview/hp-engine.js` lays OS Maps API tiles
under the d3 map by plain web-mercator arithmetic (no MapLibre, no d3-tile).
**No key is in the source**: `/#oskey=<key>` (the fragment since audit M-1) stores a Data Hub key in
that browser and strips it from the URL, the Streets button is hidden without
one, and `tests/front-page.mjs` asserts nothing is ever requested from
`api.os.uk` keyless. The grid is checked against the pin of a known postcode,
because a tile grid one tile out still looks like a map (the flood-georef
lesson). If it ships, ship self-hosted OS Open Zoomstack: no key in a page, no
CSP host, no third party in the visitor's browser (LICENSING.md has the row).

**Two gotchas found building it, both the "graceful failure" shape:**

- **CARTO serves HTTP 200 with a valid 76 KB PNG when unauthenticated** - a
  placeholder stamped "API KEY REQUIRED" on every tile. A health check on status
  and content-type PASSES on a useless tile. **Assert pixels, not status**, if a
  tile provider is ever wired in.
- **A MapLibre `symbol` layer with no `glyphs` URL means the style never
  finishes loading.** Tiles paint perfectly, `isStyleLoaded()` stays false
  forever, and the data layers are never added - a flawless street map carrying
  none of our data, which reads as a design choice rather than a fault. Poll
  readiness; do not hang data layers off a single `load` event.

## The English audit (2026-11-21 to 22)

Bill asked for one after "Whatever your view" on the planes pages "doesn't make sense". Three read-only reviewers
(hand-written pages, generated pages through their builders, JS-written text) found 176 items, every quote matched in
its file by a script: 52 wrong or misleading, 46 broken English, 31 clearer, 47 polish. No figure was wrong; the
words were. Bill's pick, "go with recommended": groups 1-3 in one batch, the 25 privacy/terms items to him one by one,
two calls his ("Reports for an address" or "a postcode"; the planes legend's "CLEAR").

Four root causes, each now held:
- **A registry label slotted into a sentence.** `noiseAuthorityPlain` is a label ('estimated', 'not applicable'), and
  "Your next steps" printed "official not applicable noise contours"; `runwayNote` ran into "..., so noise changes
  between morning and afternoon" for every city, true only of Heathrow's alternation. The steps are now numbered as
  drawn, and `runwayNote` holds the whole cause where there is one, else null.
- **A template with no count-of-1 branch** ("1 council areas score lower", "1 of its postcodes have", "1 more might fit
  but do not publish"). Each now takes the singular.
- **"Measured DEFRA".** The gate caught "DEFRA measured" but not the word before; seven map legends and eight API
  sources lines said "its measured DEFRA Round 4 55 dB Lden footprint". `tests/test_public_wording.py` now refuses
  both orders (not "measured" + "DEFRA's model", where the front page's heading meets its paragraph) and "order of
  magnitude", which is a factor of ten: the COVID caveat is x1.9, "a sense of scale".
- **A "City of" council in a sentence** ("flight paths over City of London"): `in_sentence()` in
  `scripts/build_area_pages.py`, read by the planes builder too.

Found on the way, a fact and not only words: the City of London's sources line said its schools "fall back to a
curated band", but `score_parts` scores no schools part for an English borough without Progress 8 (v3.5 removed the
band as editorial). It now says the schools part is not scored there. "1.3 times lower than the London median" became
"N% below" in all three holders (the map's crime note, `js/panel-findings.mjs`, `build_area_pages.crime_against_london`),
rounded the same way in both languages: Python's `round()` takes ties to even, so the builder uses `int(x + 0.5)`.

