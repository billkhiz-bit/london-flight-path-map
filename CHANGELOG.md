# Changelog

## 2026-12-28 - October's flights, and November's postcodes

- **The planes overhead figures now cover January to October 2026**, at the same nine airports. Most postcodes barely move:
  at Kew's TW9 3PZ, about 307 a day when Heathrow lands towards the west (it read 310) and 157 when it does both (160).
- **Postcodes follow the November 2026 edition of the ONS postcode directory** (it was August's).
- **No council area's overall score changes.** The environment score moves by 0.1 in five: up in Charnwood and Bradford,
  down in North Somerset, Oldham and Wandsworth.
- **Wandsworth's road-noise share rises from 58.3% to 61.2%** because ONS re-placed one point shared by 178 PO boxes in Nine
  Elms, not because its homes got louder.
- **A share of postcodes never prints on a band's edge it has not reached.** Dudley's road-noise share, just under half, reads
  49.95%, so the map and Find areas treat it the same way.

## 2026-12-27 - Four pieces of wording, put right

- **The privacy policy names everything our visit counter keeps.** It listed page views, referrers and screen sizes. The
  counter also keeps totals of countries, browsers and types of device, of presses of some buttons and links, and of the
  campaign tags in links we share. Nothing new is counted, and it never receives the postcode you search for.
- **The front page says its three short films are on YouTube**, before you press one, and an iPhone's screen reader now reads
  them out as a list.
- **Each UK council's energy ratings say, straight under the figure, that A is the best and that no score uses them.** It was
  the last sentence of the small print.
- **"Every UK council area" now says "we cover"**, in the December news and in the front page's answer about business use:
  we cover 97 of them.

## 2026-12-26 - The score API gives the right reasons, and credits every figure

No score or figure changes. Released to the API with the commit that carries this entry.

- **A comparison with last quarter gives the real cause of a price growth fall.** Six councils were told that others had
  sped up; five of them had slowed themselves, and Wirral's score had risen. The reason now comes from the council's own
  figures, and names both causes where there were two.
- **An affordability score that moves against its own price says why.** Merton's average price fell and so did its score,
  because the national price band it is measured against had moved.
- **The provenance of 16 Bay Area cities is complete.** Two notes went out with a blank where the published format promises
  a value.
- **The City of London's crime rate is credited to Underflight**, whose estimate it is: ONS publishes none for it.
- **The energy ratings keep their credit** when a request asks only for fields the API does not know.
- **New York says that its comparison with last quarter shows no change** because its figures have not been refreshed.

## 2026-12-26 - The full map on a phone

- **A San Francisco neighbourhood's card says which neighbourhood it is**, and its close button no longer covers its words.
- **"Change profile" on a Bay Area city opens Rankings.** On phones and tablets it drew the table over the map.
- **Choosing the council already on screen brings its answer back** when the whole map is open.
- **"Searching..." shows while an answer is open**, so a new search is seen to be on its way.
- **The pin on a postcode pulses three times, then rests**, and does not pulse for anyone who asks for less motion.
- **From the keyboard**, Enter on a Rankings row or a saved place goes to the answer, and map buttons hidden behind a
  neighbourhood's card are skipped.

## 2026-12-25 - Links in the iPhone app

- **In the iPhone app, Privacy, Terms, How it works and the area pages now open**, in the phone's browser. They only started
  the map again, because those pages are on the site and not inside the app. This comes with the app's next release; the
  website always opened them.

## 2026-12-25 - Buttons on iPhones

- **The full map's buttons no longer turn bright blue on an iPhone.** The profile buttons, the zoom buttons and "Score
  where I am" had no colour of their own, so iOS painted them its blue, too pale to read easily. They are the page's dark
  now, as they always were on other devices.
- **SAVE no longer touches the edge of its box** on a phone held upright.

## 2026-12-25 - The short films say why to watch them

- **The heading over the front page's three films is now "What a viewing won't tell you."** It listed their subjects,
  "Planes, noise and clay", and clay meant nothing before the third film's own title. "Under a minute each" stands above it.
- **On a phone the films come before the "All on YouTube" button**, which stood above them and pushed them down.

## 2026-12-24 - Short films on the front page, and the December flight procedures

- **Three short films on the front page**: Heathrow's newest noise line, why its planes swap runways at 3pm, and how to
  tell whether cracks in a wall are subsidence, each under a minute. They are links to YouTube, so nothing plays on our
  page and YouTube sets no cookies there.
- **Flight routes from the UK AIP's 24 December cycle** (AIRAC 2026-12-24): no route or procedure moved. One Cardiff
  approach chart was reissued under a new number, so its link changed; the glide angle read from it is the same. The
  sample street report was made again, since its reference names the cycle.
- **US flight procedures, cycle 2613**: New York's and the Bay Area's flight paths now come from the FAA's cycle 2613
  (effective 24 December 2026). One route changed at the seven airports: San Francisco's SAHEY4 departure is replaced by
  SAHEY5, drawn as two lines where there were three. No score moved; the credit line names the new cycle on the API, the
  full map and the Bay Area page.

## 2026-12-23 - Heathrow's consultation closed, and the site says so

- **The consultation pages now say it closed on 22 December.** The page for each of the 32 councils stays, with the
  same figures: today's flights, and the council's official noise, air and flood figures.
- **The invitations to respond are gone**: the "New" line on the front page, and the line on 220 postcode district
  pages and 32 council area pages. The front page's planes band leads to every district again, not only Heathrow's.
- **The council pages no longer say "how to respond"** (later the same day): the link to Heathrow's own page stays, for
  its documents, and the pages' descriptions no longer address "anyone responding".
- **The sample street report is made again**, without the consultation's link and with its nearby air sensor and
  monitoring station figures brought up to date.

## 2026-12-20 - Energy ratings live, and on the area pages; Birmingham and Manchester credit every source of their aircraft estimate

- **Every UK council's area page now shows its energy ratings**, under Property: the share of its homes with a
  certificate rated C or above, beside its city region's (every home in the region counted together, never an
  average of the councils), then for owner-occupied, private rented and social rented homes, each a bar from zero.
  The note under it names the register and its ten years, says the shares are of homes with a certificate, not of
  every home, and gives every count left out. Homes with no tenure recorded are mostly rated C or above, so the note
  gives their share too, and says why where the share for all homes is higher than each tenure's (ten councils). They
  are not part of the score, so the card at the top of the page never reads them. New York and Bay Area pages are
  unchanged.
- **The energy ratings below are live** in `/v1/score` from 20 December, with the privacy policy's section 5 and the
  API's published description.
- **Birmingham's and Manchester's aircraft noise estimate now names all its sources.** Where it is estimated from
  the airport's runways, each figure's provenance names the runway data (OurAirports) and the DEFRA footprint it is
  scaled to, as every other city's estimate does; until now these two named only the published routes. No score
  changes.
- **South Yorkshire's aircraft figures say why they name no source.** With no operating commercial airport in the
  city region there is no aviation dataset to credit, so their provenance stays empty and now carries a `note` saying
  so, rather than reading as a gap. The API description lists the new `note`.

## 2026-12-19, later - Energy ratings for every UK council area, in the API

- **`/v1/score` now gives each UK council area's energy ratings**, as `context.epcDistribution`: how its homes with
  an Energy Performance Certificate split across bands A to G, overall and for owner-occupied, private rented and
  social rented homes, with the median score. It is context: no score changes, and New York and the Bay Area have
  none.
- **Counted from MHCLG's register**: the latest certificate for each home lodged in the last ten years. On ONS's own
  ten years, the count matches ONS's published median for 70 of 97 council areas and comes within a point for 94.
- **What it leaves out is said**: certificates with no property reference cannot be matched to a home, so each
  council area's answer gives how many were left out (about 2% overall, more in parts of inner London).
- **The privacy policy says how it was made** (section 5): the register's full file lists homes by address, so it is
  deleted once counted, and only figures for whole council areas are kept.
- The API's list of planned additions no longer names it.

## 2026-12-19 - The site links to Underflight's YouTube channel

- **A YouTube link beside LinkedIn's**: in the front page's footer, both of the full map's footers and About's "Get in
  touch". The channel, renamed "Underflight | Your area in maps" the same day, carries the short map explainers; its
  header already linked back here. A plain link out: nothing from YouTube loads on our pages.
- **Search engines are told the channel is ours**: the front page's organisation data lists it beside the App Store and
  LinkedIn.

## 2026-12-18 - Every UK city can compare with the previous quarter

- **The API's `?compare=previous` now answers for all 13 UK city regions**, not London alone: each score comes back
  beside what it was with September's house prices, and why it moved. Until today the other twelve said "No 2026-Q3
  figures are held". New York still compares at zero change (its figures had no quarterly update); the Bay Area still
  says no earlier figures are held.
- **London's comparison is more accurate too.** Its September scores had been worked out against every other city's
  October prices, so the fastest-rising area it named for September was Hartlepool's October figure. Each city now
  takes its own September prices, and the fastest riser for September reads correctly: Sunderland, +4.7% after
  inflation. Three of London's 76 earlier scores move by 0.1. No current score changes.
- **The comparison's explanation reads true in every city.** It named London to every borough, said "the rest of
  London" moved when a price had not (the price range it is measured against is national), and said prices were
  rising "far more slowly" even where they rose faster. Each now says what happened.

## 2026-12-17 - Underflight news on the website

- **Each issue of Underflight news can now be read as a page**, at `/news/<month>/`, in the email's own look. It is
  drawn from the same file the email is sent from, so the page and the email cannot say different things. December's
  is unlisted for now: search engines are asked not to index it and nothing links to it.
- **December's issue now says house prices run to October 2026**, the roll of 16 December. It had said September.

## 2026-12-17 - A phone held upright keeps its place, and the keyboard keeps its way

- **Each new answer on an upright phone opens at its top, with the map strip open and its pin in view.** After reading
  down an answer and closing it, the next one used to open part-way down, folded, its pin under the card.
- **The whole map stays open when figures arrive late**, and the focus stays where it was; it used to close under you.
- **Closing an answer from the keyboard puts the focus in the search box**, ready for the next postcode; it had been lost
  to the page. A tap moves nothing.
- **Escape with the layers list open on the whole map closes the list alone**, and turning the phone with the city menu
  open closes the menu.
- **"Back to the answer" and the map strip show a clearer focus ring**, and with wider text spacing the answer's rows and
  score values no longer run into each other or off the card.
- **The city picker shows every city's whole name**, on two lines where it needs them: "San Francisco Bay Area" and
  six others had been cut short on a small phone.
- **With reduced motion set, the map moves to an answer in one step**, without the flight.
- **A link to the front page with a postcode opens without the page jumping** as the answer arrives.

## 2026-12-17 - A truer reason when the API cannot compare quarters

- **When the API cannot compare with the previous quarter, it now says only what it holds**: "No 2026-Q3 figures are
  held for Greater Manchester, so there is nothing to compare against." It had said the city "entered the dataset after
  2026-Q3", which stopped being true when the October roll made Q3 the previous quarter: Greater Manchester and the
  other UK city regions joined in August and September. No score or figure changed. Found by the weekly audit.

## 2026-12-16 - House prices updated to October 2026

- **Prices and price trends now come from HM Land Registry's October 2026 House Price Index**, published today, for every
  UK council area we cover, on the site, the area pages and the API. Growth is still scored after inflation, now ONS
  CPIH for October (3.7%).
- **"Compared with the previous quarter" now means October against September** for London: October is the first month
  of a new quarter, so the previous quarter is the one that ended in September.
- Most scores do not move: under the default profile 12 of 97 change, each by 0.1. The investor profile, which weights
  price growth, moves on 63.
- The worked example in the methodology (SW11 1AA) was worked through again: still 5.1.

## 2026-12-15 - One stray request on some loads of the full map, gone

- On about one load in twenty, Chrome read part of the full map's own code as if it were page text and asked the site
  for an address that does not exist. Nothing on screen changed, but it cost a wasted request. The code no longer reads
  that way; the badge and its embed code are exactly as before.

## 2026-12-14 - On a phone held upright, one top bar and the map above the answer

- **On a phone held upright, the full map has one top bar on every tab**: the city on the left, then the search. The
  country tabs and the row of small city buttons are gone from phones; the city opens a menu listing every city, each
  row large enough for a finger.
- **With an answer, the map stays in sight in a strip above it**, with the postcode's pin in the strip. Reading down
  folds the strip away. Its button opens the whole map, and "Back to the answer" (or Escape) returns.
- **The findings are one column of rows**, each opening across the full width, and the answer's close button is larger.
- On a phone held sideways, on a tablet and on a computer, nothing changes.
- **The next iPhone app (1.0.22) has the same layout and the site's own fonts.** It leaves out how often planes pass
  until it can read those figures from the site.

## 2026-12-11 - A phone held sideways shows messages and More whole; the open-data files take the new name

- **On a phone held sideways, a message stands beside the map, as an answer does.** "Not covered yet", "Not found" and
  a connection problem had one line of their words in view, their card lying over the map's Layers and location buttons.
  Now the whole message reads in a column on the right, with the map and its legend on the left.
- **On a phone held sideways, More opens as a sheet with every link at once**, in three columns above the tab bar. At
  the smallest size it showed 8 of its links; the rest sat behind the tab bar or below the screen. × or Escape closes it.
  Phones held upright and computers are unchanged.
- **The two downloads on /open-data/ are now `underflight-boroughs.csv` and `underflight-planes-overhead.zip`.** The
  files themselves are unchanged. Links to the old names (`sky-score-boroughs.csv`, `sky-score-planes-overhead.zip`) keep
  working until 7 June 2027, and the page says so in one sentence.
- **For developers: a new key's sign-up reply says `"usagePlan": "free"`.** It gave the plan's internal name until now.
  The API reference describes the plans in words instead of naming them.
- **Where the site names the score, it says "Underflight score"**: in the sign-up email, the score badge and the code
  to embed it, the area pages, /open-data/, the front page and the API reference. After the rename some places read
  "the Underflight for SW1A 1AA" or "Underflight out of 10".
- **The full map's location button has one name, "Score where I am"**, for screen readers, speech input and its tooltip:
  the words its messages already used. It was "Score my current location using GPS", so a speech-input user could not
  say what they read.
- **On a phone held sideways, scoring your location with the keyboard leaves the focus on the search box.** The button
  hides once the answer opens beside the map, and the focus fell back to the top of the page.
- **On the front page's walkthrough, the figure chosen with the keyboard has a ring you can see** against the picture.
- **security.txt lists every web address it is served on.** Each copy names all eight as Canonical, so a copy fetched
  from www, .co.uk, .io or the old address passes the standard's own check (RFC 9116), not only the one on underflight.app.

## 2026-12-10 - One street, taken apart, and a shorter "Beyond one street"

- **The front page shows what an answer is made of.** A model of the example's own streets in Kew lifts apart into the
  planes, aircraft noise, road noise and air above them, each labelled with the site's own figure for that postcode.
  Press a figure to see what it means. The film plays once as you reach it and stops with the labels on; a button plays it
  again. With motion turned off, the finished picture shows instead. It replaces the five-step walkthrough. Its label
  says where the street is: near Kew Gardens, London.
- **"Beyond one street" is three tiles instead of rows and a code sample**: the council areas one real search fits, drawn
  by Find areas' own rule; the top of the sample report; and the API's real answer for the example. The developers' code
  samples stay on /api/. Who it is for is one row of links. The API's tile is labelled "For developers" and edged in orange,
  a little apart from the two above it.
- **The front page works on older iPhones and Macs again.** One line in its scripts used a pattern that Safari before
  version 16.4 cannot read, and such a browser refuses the whole file, so the search could not run there. That line is gone,
  and a test now refuses the pattern in every script the front page loads.

## 2026-12-10 - A phone on its side shows the answer beside the map

- **The full map on a phone held sideways**: with an answer open, the map and the search take the left of the screen and
  the answer the right, at full height. On the smallest phones the answer had been left a 62-pixel strip with none of its
  words in view; it now has 246. The map beside it is live: tap another council and its answer opens. Closing the answer
  gives the whole map back. Phones held upright and computers are unchanged.
- **A searched postcode keeps its pin.** On a phone the map was drawn again a moment after each search and lost it.
- **Breathe London's sensors, a month on**: the 12-month means now run to the end of November 2026, and 121 sensors
  qualify (117 before). Fine particles (PM2.5) rose by about 0.8 µg/m³ at the middle sensor, because November 2026 was
  a smoky month in London and the November it replaced was not; nitrogen dioxide barely moved.
- **The LinkedIn links** in the footers and on About go to the company page's new address.

## 2026-12-09 - Sky Score is now Underflight

- **The product has a new name and a new web address: Underflight, at underflight.app.** Nothing else changes: the
  same company (CUBITT33 LTD) runs the same service, with the same scores, data, API and terms.
- **Every old link still works.** skyscore.co.uk, and its www, forward to the same page on underflight.app in one
  step, query included, as do underflight.co.uk and underflight.io. The app-link and security.txt files are served
  on every name, never forwarded, because Apple does not follow a redirect when it fetches its file.
- **Where the name meant the score, it says so.** "Its Underflight score", "Underflight score 5.8 / 10" on the Bay
  Area page, the score row on every area page and "How an Underflight score is worked out".
- **The terms and privacy policy name the company's new trading name** ("Underflight (formerly Sky Score)"), with a
  dated notice on /changes. Email addresses stay at skyscore.co.uk until the new mailbox is working.
- **Rebuilt with the new name:** the area pages, the Bay Area page, the sample street report and its picture, the
  talks handout, the link-preview pictures (now drawn by `scripts/render_preview_png.mjs`, which keeps the map and
  redraws the words) and the Google Play feature graphic.
- **The front page says it once, for a while:** a strip above the top bar, "Sky Score is now Underflight: the same maps
  and data under a new name. What changed", linking the /changes notice, until 9 March 2027; and the old name as the
  organisation's `alternateName` for search engines until 7 June 2027, the day skyscore.co.uk stops forwarding
  (`OLD_HOST_FORWARD_UNTIL`). `tests/test_rename_transition.py` turns red the day after each date while its piece is
  still there, so none outlives its day by accident.
- **The old name is held to the places that explain the change**: terms, privacy, the /changes notice and the
  front page's two (`test_the_former_name_only_where_the_rename_is_explained`). It found one the text swap could not
  reach, the sample area summary PDF on /reports/ ("Compiled with Sky Score"), now regenerated from today's data.
- Comments and runbooks the swap had rewritten are true again: email still goes from skyscore.co.uk, the SES identity
  verified there, and `check_aws_permissions.py` reads that identity (it was looking for one on underflight.app, which
  does not exist yet).
- **Email will live on underflight.co.uk** while the site stays on underflight.app. `scripts/brand_switch.py
  --emails-only <domain>` moves the addresses there when the mailbox is ready, and nothing else: a second full run
  of the switch would have rewritten the rename strip, the `alternateName` and the forwarding list.

## 2026-12-07 - The full map on a phone, fixed where a tap did nothing

- **The legend shows "Legend" on a phone held on its side.** On the smallest landscape screens its closed box was
  shorter than its own button, so it showed an empty frame and a grey bar. Closed, it is now one dark button like
  Layers; opened, it is unchanged.
- **The result card's close button sits where it belongs.** It was drawn under the band kept for it, which left the
  band empty at every phone size and, on the smallest phone on its side, cut the button by the card's edge.
- **With a result open on a phone, the city and country buttons work.** They were drawn above the result card but
  switched off with the rest of the map, so a tap on another city did nothing. Controls the card really covers stay
  switched off, and no longer peek over its edge.
- **A search that finds nothing gives the map back.** After a result, a search that was not found, or could not reach
  the lookup service, left the map and its controls switched off on a phone until something else happened.
- **The links under the search box sit on a small light pill.** On a phone, Privacy, Terms and More were printed
  straight across the map, through the borough outlines and flight lines on a phone held on its side. They now sit on
  a pill as wide as their words, centred under the search card; "More" opens the same card as before.

## 2026-12-07 - Score where you are on the website, and the map outlines credited

- **"Score where I am" now works on the website's full map, as it already did in the iOS app.** Press the location
  button on the map, allow your browser to share your location, and the map finds the UK postcode you are standing in
  and opens its answer. The coordinates go to postcodes.io to find that postcode and are not stored, logged or shared
  anywhere else (privacy policy s2b, noted on /changes); turning off the site's location permission in your browser
  withdraws that consent. The button shows only where the browser offers location. On a phone it steps aside while the
  Layers panel is open, and on a phone held on its side it stands beside Layers.
- **How it works credits the outlines the maps are drawn from.** Every UK council comes from the Office for National
  Statistics' district boundaries (via the UK-GeoJSON project, under the Open Government Licence), and New York's
  boroughs from NYC City Planning (via Click That Hood, MIT licence). Neither was credited before.

## 2026-12-04 - The news email before its first send, and a weekly audit's fixes

- **The news email's unsubscribe button works in Gmail and Yahoo.** The header those mail apps read for their own
  unsubscribe button went out in an encoded form they do not accept, so they would most likely have shown no button.
  It now goes out as one plain line. The email also gained headings (the month, and each change), so a screen reader
  can move from one change to the next.
- **A score request during a postcode lookup outage now says so.** When the service we look postcodes up with could not
  answer, the score API said "Postcode not recognised" (a 404). It now answers 503 ("unavailable just now, try again
  shortly"), or 502 if the answer could not be read, as the environment route has since November. The badge says
  "Unavailable" instead of "Not covered".
- **A terminated postcode no longer carries old air figures.** With `includeTerminated`, a retired postcode was given
  road noise and air quality readings that are only kept up to date for live postcodes: its air figures were DEFRA's
  2022 maps, labelled 2025. It now gets none, and the response's notices say why. Those readings were never scored, so
  no score moves.
- **Unsubscribing removes every membership at that inbox.** Someone signed up as both `name@` and `name+news@` (one
  inbox) received nothing after unsubscribing either, but the second membership was kept. It is now deleted too, as
  the privacy policy says.
- **The API spec and the area handout name the air model from the data.** Both still said "PCM", the model DEFRA used
  until 2024.
- **The privacy policy names the news sender's send notes.** Each news email leaves a short note that it went to that
  address, under a one-way hash rather than the address, so nobody gets the same email twice. Section 2a now says so,
  that we treat it as personal data, and that it is deleted within about two weeks of the end of the month, even after
  an unsubscribe (noted on /changes).

## 2026-12-01 - Air quality moves to DEFRA's 2025 maps, and the API page explains a 404

- **Air quality now uses DEFRA's 2025 maps, from DEFRA's new model.** For 2025 DEFRA replaced its PCM model with a new
  national model, CMAQ-Urban. We checked it against DEFRA's own background monitors first: it matches them better than
  the old model did, most of all in London, where the old maps read nitrogen dioxide about 2 µg/m³ too high. City
  figures fall, many rural and suburban ones rise, and fine particles rose almost everywhere in 2025. Of 97 UK council
  areas, 21 scores moved, each by 0.1. The monitors shown beside the map moved to 2025 as well.
- **The API page now says what each "not found" answer means.** A fold under the sample request, "Got a 404? It always
  says why", lists each message the score API sends when it cannot give a score, and what to send instead: a postcode
  outside the places we cover, one we do not recognise, a city it is not in, or a US ZIP outside New York City and the
  Bay Area.

## 2026-11-30 - The street report knows a street past the end of an approach line

- **The street report no longer says "at the runway" in central London.** The map draws each final approach from the
  runway out to where landing aircraft are at 3,000 ft, 17.4 km out at Heathrow. A postcode past that point, as most of
  Chelsea and Westminster are, was told its nearest point of Heathrow's approach was "at the runway", and that it sat
  "level with the runway". The routes table now says "past its far end", gives no height there, and the line under it
  says where that airport's approach lines stop.
- **The UK flight routes from the 26 November cycle went live** (no route moved).
- **When the score API cannot answer, its log now says which kind of reason** (for example, a postcode outside the
  places we cover, or one we do not recognise), so a developer whose requests fail can be helped. It records the kind
  only, never the postcode or the place; the response is unchanged, and privacy policy s2d says so.

## 2026-11-28 - Pictures in contrast themes, room for wider text, and a sign-up that keeps its list to itself

- **The map's tile pictures show in a Windows contrast theme.** The rating strip marks its choice, the 100 squares,
  the bars and the yardstick draw in the theme's own colours, and so do the front page's bars against California.
  Before, a contrast theme painted each bar the colour of its track, so the pictures vanished.
- **The front page fits a 320 px phone when someone widens the text spacing.** The developers' button may now wrap,
  so the "Beyond one street" band no longer runs off the screen.
- **A sign-up's reply takes the same time whoever asks.** An address that had unsubscribed was answered a little
  sooner than anyone else, which could have told a stranger that it was on our do-not-email list.
- **Sign-up, chat and saved places stop well inside their time limit** (went live this morning), Bay Area prices on
  the front page read as the map writes them, and the privacy and terms pages draw the site's own focus ring.
- **The four self-hosted fonts now ship with their licence** (`/fonts/OFL.txt`), each with its own copyright notice.
- **Flight routes from the UK AIP's 26 November cycle** (AIRAC 2026-11-26): no route or procedure moved. London
  City's four departure coding tables were reissued under new chart numbers, so their links changed; the waypoints
  read from them are the same. The sample street report was made again, since its reference names the cycle.

## 2026-11-27 - Saying stop means stop, and the Bay Area cards are heard

- **An unsubscribe now covers every form of the address.** Someone who stops our emails is no longer written to from a
  sign-up typed as `name+tag@` or, at Gmail, with dots in a different place: the do-not-email list is read by the
  address and by the inbox it reaches. An unsubscribe also deletes every unsubscribe link we ever made for the address,
  and the news sender's record of who has an issue holds no address and expires a week after the issue's month.
- **News by email sends each copy once.** Each member's copy is recorded before it is sent, so a second run, or two at
  once, can never send it twice.
- **"Score where I am" in the app finds a postcode up to 2 km away**, so someone in a park or at an airfield in the UK
  is no longer told the button only works in the UK.
- **Delete all saved places tells the truth in a browser that blocks site storage**: it now deletes what was saved,
  instead of saying "Deleted" while the places stayed stored.
- **The Bay Area cards for screen readers**: the "At a glance" verdicts ("Poor", "Low") are read out, the card's
  headline is said when it opens, and its "Change profile" and Bay Area page links show the site's focus ring.
- **A Bay Area price reads the same on the front page as on the map** ("$605k", not "$0.60M").
- **The privacy and terms pages show the site's focus ring** on every link, not the browser's faint amber one.
- **Sign-up, the chat and saved places always answer in time**: on a slow day at AWS they could run past their
  time limit and fail without a readable reply; each now waits less, and sign-up no longer retries creating a key
  or sending an email, so a slow moment can never make two.

## 2026-11-26 - The Bay Area's cities answer first

- **Every Bay Area city opens on its answer**, as a UK postcode does: a headline saying how its road noise, crime and
  flood risk stand against California as a whole ("San Francisco has more road noise and crime than California as a
  whole, and far less flood risk"), with "Worth a look" and "Good here" pills. The same sentence heads the city's card on
  the front page, the full map and its area page, from one rule: a share within a quarter of California's figure either
  way is not called more or less, and double or half is "far" more or less. A ZIP's headline names its city, because a
  ZIP is scored as the city where half or more of its residents live.
- **Each share beside California's figure**: the front page draws a bar per share with California marked; the full map's
  tiles draw the city's figure and California's from zero. Every input, with its source and year, is still there under
  "All the detail" on the front page and below the tiles on the map.
- **No headline leads with a flight path**: a published route says where planes may fly, not how often they do.
- **A new Bay Area result opens at its top on a phone**: the last card's scroll position used to carry over to the next.

## 2026-11-26 - The terms and privacy policy say what the site does today

- The terms and privacy policy were brought up to date with the site: news by email, reports sent by email, the people
  we contact about our work and how we choose them, the data sources each part of the site uses, and the subprocessors
  that handle data for us. `/changes` carries the notice.

## 2026-11-26 - The FAA's November procedures, a shorter front page, and the planes counts as open data

- **US flight procedures, cycle 2612**: New York's and the Bay Area's flight paths now come from the FAA's cycle 2612
  (effective 26 November 2026). No route changed at any of the seven airports, so no score moved; the credit line names
  the new cycle on the API, the full map and the Bay Area page.
- **The example answer, easier to read**: the front page's example card is one grey, with one dark verdict marked "!"
  where a figure is over its WHO guideline. The page also names the scripts and fonts it needs up front, so the example
  fills in sooner on a phone (1.44 s to 1.14 s, measured on a throttled phone).
- **A shorter front page**: the sections below the walkthrough are one band: the other ways in (find areas, reports,
  data), the developers' request beside them, who it is for, and Book a demo. The approach strip's section is gone from
  the front page; it stays on How it works.
- **The planes counts as open data**: the planes overhead counts are offered as a download on the open data page under
  the Open Database Licence, as their source, adsb.lol's flight tracks, requires.
- **Unused notes removed**: 152 hand-written council notes on flood, air, healthcare and transport (London and New
  York) that no page showed were deleted from the data file. Four London flood notes had contradicted the Environment
  Agency's own figures.
- **Sign-up fixes**: a sign-up email that fails to send no longer uses up one of the day's sends; "Use a different
  address" no longer offers a send the server would refuse; the map's score alert stays sent when the profile changes;
  and a screen reader now reads the masked email address out in words.

## 2026-11-24 - Delete all saved places, and the 23 November audit's fixes

- **Saved places: "Delete all"** under the list, which asks in place and removes them in one request; a browser that has
  saved nothing sends nothing.
- **The 23 November audit's fixes**: focus kept on buttons while they are busy, focus rings measured on the map,
  Windows contrast themes keeping legend keys and selections, and a way off the do-not-email list on request.
- **The API's aviation source lines** are in sentence case and name no address an area page lacks.

## 2026-11-22 - News by email

- **News by email** on the front page: news only, at most one email a month, confirmed with one click from the email,
  whose links all say skyscore.co.uk. The page says a first email may land in Junk or Spam.
- **"Who it is for"** is one band with the other ways in.
- The English audit's wording fixes; "measured" is never said of a DEFRA map figure.

## 2026-11-20 - A council area's detail says what its area page adds, and no school claims

- **"All the detail" for a council area, rebuilt**: on the full map, a council area's "All the detail" repeated the
  answer card and tiles above it, word for word. It now holds what the council's area page has and the tiles do not:
  the planes overhead pages for its postcode districts (with the Heathrow consultation link while it is open), and
  where the numbers come from. Both are the area page's own, checked against every council's page. The price tile now
  also says how prices moved after inflation, the change the price growth score reads, which only the old section said.
- **No more hand-written school claims**: the Schools tile no longer shows the 38 hand-written notes on London and
  New York schools ("Best state schools in London", "Major draw for families" and the like), which no source backed.
  It still shows the Department for Education's Progress 8 rating, which is what the score uses.
- **Barking and Dagenham's link works**: the map's "Open its area page" link for Barking and Dagenham led nowhere.
  It now opens the council's page, and the card names the council in full.
- **The front page's example holds still on phones**: on most phones the example's three tiles grew a line taller as
  their figures arrived. The room is now kept from the start.
- **A closed air monitor's dates**: where the nearest DEFRA monitor closed during the year (Canterbury, 4 November
  2024), the site and the API now both say its readings cover 1 January to 4 November 2024, not the whole year.

## 2026-11-19 - A council area opens on its answer, and the map gives no buying advice

- **A council area opens on its answer, as a postcode does**: on the full map, a click on a council area, a Rankings or
  Find areas row, or a link to one now opens the dark answer card: one sentence on what stands out, each finding marked
  worth a look or good here, and the score. The sentence is the council's own area page's, word for word. Everything
  the panel said before is still there, under "All the detail".
- **No buying advice**: the panel's "Property advice" notes are gone, all 38 of them (London's 33 and New York's 5).
  They told readers where to negotiate and what to avoid. The section is now "Prices". Nine notes about aircraft were
  cut back to plain facts.
- **One way to find the nearest airport, everywhere**: the full map, the front page and the street report now name
  the nearest airport by one rule: every UK airport with published routes, measured to its runway, within 30 km.
  Wigan's map had said Manchester where its report said Liverpool.
- **Twelve planes pages near Liverpool say so first**: L35, WA3, WA9 to WA12 and WN1 to WN6 now open with a box under
  the heading, for example "Liverpool is the nearest airport to all 732 of L35's measured postcodes, 4.8 to 11.2 km
  away, and it is not one of the nine airports we count."
- **The free street report**: a copy made while a planes file could not be downloaded now stops and says so. Until
  now it left the planes out, as if the district were not counted. Its aircraft card prints the figure to one decimal,
  the same figure it compares with the WHO guideline (45.2 dB had printed "45 dB ..., over the WHO guideline of 45").
  The planes card no longer shows a "Next step" that was not a step, and each page's section headings now sit under
  that page's heading for screen readers. The sample report is remade.
- **The full map keeps your place when it draws an answer again**: when the council figures arrive after an answer is
  already showing, or you change the buyer profile, the panel used to be drawn again from scratch. Any tile you had open
  shut, the keyboard focus jumped to the top of the page, a typed email went, and a screen reader heard "Results loaded"
  a second time. Now the open tiles stay open, the focus stays where it was, nothing is said again, and the answers it
  already has are not asked for again. A profile change says the new score. Two older faults went with it: changing the
  profile after a search found nothing brought back the last council you had looked at, and a postcode sent while a
  council's card was showing and the council figures were still arriving was dropped without a word. And a search for
  a postcode outside our areas, sent before the map had finished drawing, no longer sticks on "Searching".
- **For developers**: `/v1/environment` now returns `airMeasuredNearby`, the nearest Breathe London sensor and DEFRA
  monitor within 5 km of the point, with their readings as the site shows them. These are measured, shown only, and
  never scored.

## 2026-11-18 - House prices are September 2026's

- **House prices are now September 2026's** (HM Land Registry's index; inflation 3.6%, ONS). 84 of 97 UK council
  prices and all 97 trends moved. No balanced score moves by more than 0.1 (36 of 97 move); the investor view, the
  only one that weights price growth, moves on 71, the largest Calderdale 8.3 to 7.0.
- **The top of the national price range fell**, from £732,271 to £700,172, because the City of London's average fell
  8.7% and Hammersmith and Fulham's 2.9%. The dearest councils' affordability moves with it: Wandsworth, the
  methodology's worked example, now sits at the top of the range and reads 0.1, and SW11 1AA's balanced score goes
  5.1 to 5.0. The worked example, How it works and every area page were rebuilt from the new figures.

## 2026-11-17 - Planes overhead says when the nearest airport is one we do not count

- **Near an airport we do not count, the planes answer now says so by name**: "Leeds Bradford, 9.7 km away, is not one of the nine airports we count." It comes first in the planes box on the front page, on the full map's planes tile and in the street report, with the same distance as the page's own nearest-airport line. Until now a Leeds postcode read "Under 1 a day from each airport" right above the line saying it is under a Leeds Bradford approach; Speke, beside Liverpool's runway, showed only Manchester's figures; and Newcastle and Middlesbrough postcodes said nothing about their own airports.
- **No headline claims few planes there**: where that sentence shows, the answer's headline no longer leads with the planes, as already where other flying passes over.

## 2026-11-16 - Planes overhead counts September, and Leeds Bradford comes off

- **Planes overhead now counts January to September 2026**: the CAA published its September airport figures on 12 November. Nine of the airports we count matched them closely (96.5% to 98.9% of the official totals), so their September days join the counts. Most figures moved by less than one plane a day. Heathrow's mixed-direction days moved most, because only three September days were mixed (Kew on such a day: 168 to 160).
- **Leeds Bradford is no longer counted**: in September our tracking counted 108% of the CAA's figure there, outside the 95% to 105% every month must meet. We found helicopters passing low near the airfield, and practice approaches that climb away without landing, counted as landings and take-offs. Until that is fixed and checked, there are no planes figures for Leeds Bradford: West Yorkshire's 46 district pages are withdrawn, and postcodes there say that other flying passes over too.
- **Two more district pages are withdrawn**: M40 in Manchester and WC1H in London. Their busiest postcode now reads 9 a day, under the 10 a day a page needs.
- **"Under 1 a day" in tiles**: where no counted airport sends a plane a day over a postcode, the front page now shows the same three tiles as any other planes answer (west, both ways, east), not a sentence on its own.
- **The sample street report is remade** with the new counts.

## 2026-11-13 (evening) - Area pages lead with the answer, and the example says what each figure is against

- **Every area page opens on its answer**: a dark card at the top, as on the full map, says in one sentence what stands out for that council, then marks each finding worth a look or good here, each linking to its detail lower down. The score and its five parts now sit in the card. Every finding below is word for word as before.
- **The front page's example says what each figure is against**: under the aircraft noise figure, whether it is over or under the WHO guideline; under the air figure, the WHO guideline; under the planes figure, how often Heathrow flew that way.
- **Breathe London's sensors, a month on**: the 12-month means now run to the end of October 2026. 117 sensors qualify (116 before); most figures moved by less than 1 µg/m³.

## 2026-11-13 - Tidier errors, a fresh report picture, and two notes reworded

- **Bad sign-up requests get a plain answer**: a sign-up sent with something other than text in a field was answered as a server fault. It is now told what was wrong. Removing a saved place with an over-long postcode is the same.
- **The report picture on the front page stays current**: after the sample report was remade, a returning visitor's phone could keep showing the old picture. It now checks for a newer one.
- **Two data notes say "modelled"**: two of our published data files described DEFRA's aircraft noise map as "measured". DEFRA's map is a model; the notes now say so.
- **Reports keep their smallest text readable**: a report with any text under 8 pt, chart labels included, is no longer produced.
- **A report's reference now covers its planes counts**: from 14 November, checking a copy also checks the planes figures it prints, so a copy made before a planes update no longer reads as current. Copies made earlier still check the way they were made.
- **Credits say where the planes counts come from**: the front page, Pricing, the API page, About and How it works now say "official public data and community flight tracking", as the reports do.
- **Shorter titles and descriptions in search results**: ten pages had titles or descriptions too long for a search result to show whole.
- **A postcode answer stays put**: on the full map, a postcode answered in the first moments after the page opened could be replaced by its council's panel when the rest of the data arrived. It now stays the postcode's answer.
- **Smaller corrections**: the full map's air panel stays quiet, rather than failing, if an older copy of its code is still cached.

## 2026-11-12 (night) - A phone keeps its place, plainer words, and the last audit fixes

- **Choosing a buyer profile on a phone keeps you on Rankings**: with a result open, picking a profile threw the phone back to Search and drew the ranking table over the map. It now re-sorts the ranking where you are.
- **Escape closes one thing at a time**: on a phone with a result open, Escape on the Layers menu also closed the result. It now closes the menu, and a second Escape closes the result.
- **Isle of Man and Channel Islands postcodes are answered plainly**: the front page showed a message meant for developers. It now says these postcodes have no map reference, as the API page does.
- **Tied prices say so**: 16 Bay Area cities whose home values sit at the Census's top figure each read "35 of 50" by price, as if they were in order. They now say "joint 35th", and how many share the figure.
- **The API page names all of what it covers**: 97 council areas in 13 UK city regions, plus New York's 5 boroughs and 50 Bay Area cities. It said "97 boroughs" and left out the Bay Area.
- **Smaller corrections**: the open data page compares DEFRA's map with the CAA's 2025 contours (it still said 2024); the About page says the Bay Area is now scored; three buttons on the full map show the same focus ring as the rest of the site; and the ring that guides a first visit to the search box is a deeper orange, easier to see against the panel.

## 2026-11-12 (late) - Five fixes on the full map, and a check on the sample report

- **Nine London place names answer again**: Mayfair, Southall, Hendon, Fitzrovia, Mill Hill, Neasden, Palmers Green, Limehouse and Wallington each looked up a postcode Royal Mail had retired, so the search said "not found". Each now uses a live postcode nearby in the same district, and a check holds every place name to a live postcode.
- **A council's name opens it from any city's map**: typing "Birmingham" on London's map said "not found"; it now opens Birmingham on the West Midlands map. Only a council's whole name does this, never part of one.
- **A click shows the profile you chose**: outside London, clicking a council after changing the buyer profile showed the old profile's score under the new profile's name.
- **Changing the profile no longer brings back an old result**: after switching city or closing a result, a profile change could redraw the last postcode in the new city, with the new city's stations.
- **A San Francisco ZIP keeps its card**: the first San Francisco ZIP looked up in a visit lost its ZIP details about a second later, when the neighbourhood list arrived.
- **The sample street report is checked against today's figures**: its reference and headline are recomputed from today's data before every release, so a data update can no longer leave the public sample out of date unnoticed.

## 2026-11-12 (evening) - Four corrections from the audit

- **A postcode district search finds the right council**: searching a district that spans two councils, such as TW15 Ashford, used the first council in alphabetical order, so Ashford was shown Hounslow's figures and Uxbridge (UB8) was called not covered. It now takes the council at the district's centre.
- **The full map's summary no longer promises growth it has not checked**: "and strong growth" was said from the affordability score, so 19 council areas with weak price growth were told otherwise. It now reads the growth score.
- **The planes pages name a district's councils from its homes**: the counts already left out PO boxes, but the list of councils did not, so SW1P was listed under Wandsworth through a mail centre's post boxes. Four council pages lose a link that came only from PO boxes.
- **The Healthcare card says where its rating comes from**: it read "not sourced" in nine city regions, though every rating comes from the NHS register of GP practices. It now says so.
- **Two fixes for screen reader users**: in New York the map's Labels button now says it is on, as it is; and the API demo page now says in one line when it is fetching, what the score is, or what went wrong.

## 2026-11-12 (afternoon) - The street report, three pages, the answer first

- **Page 1 is the answer**: the one-line answer, then a card for each topic (aircraft noise, planes overhead, road noise, air) saying in a word whether it is worth a look, good here or there for context, with the figure, a next step and the page its detail is on. Then the key figures, the map and a box saying when the report was made, how current each source is, and how to check it.
- **Page 2 is the noise in detail** (the flight routes, the planes overhead, how the postcode compares with its district, road noise and where to have your say); **page 3 is the air** and how to read the report.
- **Bigger text throughout**, and every page carries the report's reference and "Page 1 of 3".
- **A printed report can be checked like a free one**: it now states its reference and the link that re-makes it from today's data.
- **"What this shows" is gone**: its lines now sit beside what they explain.

## 2026-11-12 - Heathrow's traffic, compared like for like, and a healthcare lookup that says when it could not check

- **Heathrow's 2025 traffic matched 2019's**: the full map, the API page and the methodology said 2025's flights were 2% below 2019's. That figure is in the CAA's own report, but it sets 2025's whole-year average against 2019's summer average, and summers are busier. Year against year, 2025 had as many flights as 2019, so the CAA's 2025 noise footprint being 19% smaller than 2019's is on the same traffic.
- **The healthcare lookup no longer says "no GP nearby" when it could not check**: when the free map service it asks is busy, it can send back an error that looks like an empty answer, and that was shown as "no GP, pharmacy or hospital within 1.5 km". It now shows the NHS search links, as it does for any other failure.
- **The healthcare lookup answers only for places in the UK**: nothing on the site or the extension asks about anywhere else, and a request for a point abroad could keep the service busy for 26 seconds.

## 2026-11-11 (night) - The street report, as the site shows it

- **The street report now reads like the site**: it opens with the same one-line answer as the map and the front page, then shows the planes overhead as the site's chart, road noise as the map's bars against the WHO guideline, and the air as the map's charts with their key. The repeated summary lines are gone, and the district comparison's one new fact now sits under its chart.
- **The small print is bigger**: the notes are 10 pt (they were 7.6), the captions 9 and the sources 8. Nothing on the report prints smaller than 8 pt, the labels inside its charts and map included.
- **Two pages**: page 1 is the aircraft answer and page 2 the air, the links and how to read the report. A postcode under two airports or beside six routes still fits two pages.
- **Three fixes from the 12 Nov audit, before it shipped**: where the data answers for a neighbouring postcode, the report no longer shows that neighbour's road noise as yours (neighbours can differ by 20 dB); a postcode with fewer than one plane a day now carries the same rules and flight-tracking credit as one with a chart; and outside London the "Have your say" label no longer sits over nothing.
- **The reports page says how the planes are counted**: from community flight tracking, checked against the CAA's monthly totals, beside the official sources; and the free report is described as two pages, as it is.

## 2026-11-11 (evening) - Tidier search results and links

- **Every area and planes overhead page reads whole in a search result**: titles fit in 60 characters and descriptions in 160, so search engines stop cutting them off. A link to any of them pasted into a chat or a post now shows its title and description.
- **The full map's air readings say each caveat once**: the sensor's and the monitor's own rows already say provisional and ratified, so the note under them now keeps only the roadside reading and the hours rule.
- **The comparison bars are easier to see**: the grey bar for the WHO guideline or a typical borough was faint against its track on the map and the area pages; it is now clearly darker, in light and dark mode.
- **The full map's heading tells screen readers what the page is**: "Sky Score: noise and liveability map".

## 2026-11-11 - Less text in the answer's folds

- **Before you search, the full map says what a search tells you**: noise and planes, air and flood, living here, property, one line each, then example places to tap. The example buttons are softer and match the cards, and the disclaimer reads as a note rather than a black bar (every word kept).

- **The full map shows you where to start.** On a first visit a light runs twice round the search box, then it keeps a still orange ring until your first search; on a phone, three example places sit under the box to tap. Every area has its own examples now, where only London had them. The dark banner over the map has gone.
- **Bristol's and Teesside's suggestions now work**: Bristol's said to search "Bristol" or "Weston" and Teesside's "Stockton", and none of the three found anything. They now name City of Bristol, North Somerset and Stockton-on-Tees.
- **The sample street report is up to date**: fine particles at Kew read 8.6 on it and 8.5 on the site since the air figures were reloaded on 10 November.

- **"How the planes are counted" is a chart now, not paragraphs.** Each kind of day is a row with its share of days and a dot at its figure, shaded in the full map's planes colours; the meaning of "overhead" sits beside a small drawing of it, and the day rule, the check against the CAA's figures and the PO-box rule are three short points. About 90 words where there were 160. The full map's planes tile draws the same chart.
- **"About the air readings" is shorter too**: the chart, where the sensor stands (roadside, 0.7 m from the kerb at Kew), and its caveats as three points.
- **How it works now credits every source**: Breathe London's sensors, DEFRA's official monitors and the energy performance register join the list the folds link to.

## 2026-11-10 - The answer card for everyone

- **The front page's answer is easier to scan below the planes.** Each nearby fact is a tile that leads with its figure (10.2 km to Heathrow, about 1,800 ft for the aircraft overhead, 20 m to the station), the council's Sky Score and flood share sit in a small card, the map is one clear button, and each fold says what is inside before you open it.

- **Planes overhead leaves out PO boxes and other bulk-mail postcodes**, which sit at a delivery office, not at homes. A district's busiest figure is now its homes': SW1P (Westminster) reads up to 44 a day, not 307, and Earl's Court SW5 5, not 305. Every page says how many it leaves out. Seven district pages whose homes see too few planes for a page are withdrawn; a postcode search still answers for each home.

- **The map's answer card says in words what stands out**: the pills now sit under "Worth a look" and "Good here", each with a mark (! or a tick), so their meaning no longer rests on a dot's colour, and a screen reader hears "Crime, good here".
- **A card you have opened stays open while the rest of the answer arrives**, and the keyboard stays where it was. Late answers used to shut it and send the focus to the top of the page.
- **If the front page's map data fails to load, a search says so** ("Reloading the page usually fixes it"), where it used to say "Looking it up..." for ever.
- **Every postcode's NO2 and PM2.5 figure now matches DEFRA's map to the decimal.** About 1 in 20 was 0.1 µg/m³ out, because the figure was rounded twice on its way to you.
- **The full map no longer sends a place name to postcodes.io while you type**: only the start of a postcode, as the front page already did.
- **Changing the buyer profile tells a screen reader the new score**, and keeps the 1 km picture complete.
- **On a 320 px phone, the Schools scale fits its card.** The front page's typing caret stops after a few blinks, and its "no place by that name" hint is read out.
- **The front page lists Gatwick, Stansted and Luton as the nearest airport** where they are, where it used to file them under "Flight paths".

## 2026-11-09 - "All the detail" at a glance

- **The full map's "All the detail" opens on a picture of what is within 1 km of the postcode**: a line each for stations, doctors and clinics, pharmacies and hospitals, every place a dot at its distance.
- **Then a card for each nearest thing**: the nearest station, doctor, pharmacy and helipad, the airports, how many doctors and clinics are within 1 km, today's line status and the energy rating. Tap a card for its full list. Where a list holds only the nearest five of a kind and all five are close by, the card says "5 or more".
- **On a phone the cards run one to a row**, each figure on the right, so opening one only pushes the rest down, with no gaps beside it.
- **Listings, sold prices, the badge and next steps are now four rows** that open when tapped.
- **The score shows each part's own score** ("Quiet skies 6.4 out of 10 · counts for 32%"), so changing the buyer profile no longer looks as if the noise changed. The detail's text is on the same scale as the cards above it.
- **The planes overhead card names its main source** (the flight tracks and their licence) and points to the rest, which stay listed under "About these figures" in the same card.
- **The sitemap no longer lists the API status page**, which asks search engines not to index it.
- **On the full map, pressing Enter before the postcode suggestions arrive no longer leaves the list over the answer.**
- **"All the detail" says when there is no hospital, doctor or pharmacy within 1.5 km**, where it used to drop the line (TW9 3PZ lost its hospitals line) or say healthcare was unavailable.

## 2026-11-08 (night) - The map's postcode panel answers first, in plain words

- **The full map's postcode panel opens on an answer card.** A headline says what the place is like in one sentence (the same sentence the front page gives it), pills show what stands out to watch for and what is good, and the score sits beside them.
- **Each finding is one line until you tap it**: "Road noise · Moderate", "Crime · Medium". Tapping opens a plain explanation with a picture where an honest one exists: the rating among its own words, a share of postcodes as 100 squares, or figures side by side from zero. Then a sentence or two with the number inside, a tip where one helps, and the source.
- **The score says whose it is and how it compares**: "Score for a balanced buyer", where it sits among the city's council areas, and the points each part earns. A part a buyer profile does not count says so, and the profile can be changed right there; the whole map follows it.
- **"Weak" scores are now called "Low".**
- **"All the detail" keeps its tools** (stations, NHS services, listings, sold prices, the badge) and loses the sections that repeated the findings, including a summary that called aircraft noise "unlikely to be a significant factor" beside hundreds of planes a day.

## 2026-11-08 (evening) - A search sent while the front page loads

- **A search typed before the front page has finished loading now gets its answer.** It used to say "Could not reach the data just now", which was not true, or "not found" for a council area; and the example answer, arriving after it, could leave the page showing neither. The search is now said to be heard straight away and answered as soon as the map is drawn, and the example no longer steps in once you have searched.

## 2026-11-08 - The Bay Area is scored on the site

- **The Bay Area's 50 cities now show their scores** on the full map, the Bay Area page, the front page and 50 new area pages, equal to the API's. Every score says it is built on US scales and cannot be compared with a UK score; growth is not scored there, and a city missing an input is marked and says why.
- **The coverage sentence drops "(facts only)"**: 97 council areas in 13 UK city regions, plus New York's 5 boroughs and 50 Bay Area cities.
- **The Bay Area ranking orders cities by score**, as every other city's does.

## 2026-11-07 (night) - The answer as the headline; About fits a narrow window

- **The front page leads with the answer.** Once a place's answer is on show, the headline says its plainest finding: how many planes pass over it on most days, or that it sees fewer than 10 a day, or where its aircraft noise is over the WHO guideline. A place we hold nothing for keeps the question. Without JavaScript the headline is the question, and the page does not move when it changes.
- **About's section links fit a narrow window.** Below 900 px they read Why, How it grew, Questions, Talks, Who it's for and Contact, so a mouse can reach every one.

## 2026-11-07 - Clearer API errors

- **`/v1/environment` says when its postcode lookup fails.** It answered 404, its answer for a point with no postcode near it, when its own call to postcodes.io failed too. It now answers 503 with `Retry-After` when that lookup cannot be reached, and 502 when the lookup's answer cannot be read; 404 means only "no postcode here".
- **The API's own error replies can be read by a browser.** A throttled request's 429 and a missing key's 403 now carry the same CORS header as every other answer, so a web page can tell a throttle from a dropped connection.
- **The API page's "Try a request"** says the API is busy only when it really was throttled.

## 2026-11-06 - About's links, postcode suggestions, and the Heathrow comparison

- **About's links stand out.** A section link fills orange under the pointer, and links in the text are dark orange.
- **The Heathrow comparison says what it compares.** The full map and the API page said the 2021 map and the CAA's 2025 contours were different models. Both are the CAA's model, run on different years, and the pages now say so. The phrase "a highly anomalous situation" is now credited to Heathrow's Noise Action Plan, where it was read.
- **Arriving on the front page looks nothing up at postcodes.io, or connects to it.** The example's place is held in the page, so nothing goes there until you type or search.
- **The postcode boxes on the front page and the API page suggest the rest of a postcode as you type.** While you type, only the start of a postcode is sent to postcodes.io, never a place name.
- **The API page says what we hold.** Outside the city regions we cover, a missing figure is one we do not hold, which DEFRA may still map.

## 2026-11-05 - Try a request; About and How it works rebuilt

- **The API page lets you send a real request.** Type a postcode and see the request, its answer and each figure land on a card, in curl, Python or JavaScript. It uses the open route, so no key is needed. It says when an answer is for a neighbouring postcode and which figures an answer lacks.
- **About opens on a photo of the map being explained.** The promises and the questions sit on coloured bands, the contact band is dark, and "How it grew" is a grid on a wide screen, with arrows in date order and the talks and demos among the steps, each step linking on to what it describes. The page's section links stay in view as you scroll. Those three cards are the only new words.
- **How it works starts with the short version.** The worked example is open, with a bar for each score, the five scores are cards and the folds are full-width rows. No word changed.
- **The Bay Area page joins the site's palette**, the last page to do so.
- **The developers band** sizes its cards to the answer, so a figure with two neighbours no longer wraps on a phone.

## 2026-11-04 (night) - Faster first answer; an honest word in the API

- **Area and planes pages share the site's look.** All 103 area pages, 464 planes pages, the consultation pack, open data and the 404 page move to the site's palette and Geist headlines; the area and planes pages take Stitch's layout. An area page says each finding in plain words ("Recorded crime is close to the London median", "Schools are above average") and now prints the London median beside the rate; a planes page leads with "Up to 318 a day" for each way the airport flies, with its postcodes counted under it. Area pages draw what truly compares: bars for the share of postcodes over the road noise guideline or at flood risk, and for air, crime and price against the WHO guideline or the city's median; a labelled strip for each rating. No source figure or credit changed. Dark mode kept.
- **The full map's crime finding** no longer repeats its figure outside London.
- **The full map's panel leads with its findings.** Four groups (noise and planes, air and flood, living here, property), each finding in plain words with its number under it; every earlier section is still there, in "All the detail". The first screen of a postcode's panel falls from about 1,200 words to about 480.
- **Pricing has a colour for each audience**: orange for homes and firms, blue for councils, dark for developers. No price or term changed.
- **The panel's email label** no longer shows beside its box: its class had no rule on the map.
- **`/v1/environment`**: `aircraftQuietCoverage` now says `modelled` where it said `measured`. A DEFRA noise map is a model; only an
  instrument's reading is measured. The values are now `modelled`, `city` and `outside`.
- **The front page's example** arrives sooner: the first request after a quiet spell no longer takes about 2.5 seconds.

## 2026-11-04 (evening) - A calmer answer

- **The answer after a search** leads with the figures, the planes as three tiles and one "Nearby" list, at under half the
  words. Every definition, credit and way to act is kept, a tap away, and now in pictures where that is clearer: how the
  airport's days split, the overhead rule as a drawing, and the air on one scale.
- **The postcode box** shows what it takes when you click it, says what each place is as you type, and spots a full postcode.
  Nothing you type is sent until you search.
- **The page arrives in place**: the example's frame is there from the first moment, so nothing jumps as the figures land.
- **"London from above"** has a new, sharper picture of Hounslow, its buildings coloured by aircraft noise.
- **A visitor with animation turned off** can press Play to see the API at work.
- **Fixed**: the air chart's caption read "MG/M\u00b3", when the unit is \u00b5g/m\u00b3.

## 2026-11-04 - A new front page

- **Two columns**: the question, the search and the answer on the left, the live map beside them with nothing over it.
- **The example opens compact**: three figures for Kew as tiles, with the whole answer one press away.
- **Free to search, no cookies, no ads**, said under the search box.
- **The API, shown working**: in the developers band a request types itself, the real answer arrives, and its figures light
  up as tiles. It plays once; with animation turned off, everything is simply there. The free quota is there too.
- **One city switch** on the map, "Map: London", and a way to open the full map on the same city.
- **Below the map**: how a search works in five steps, the approach from above, what else the site does, the API in three
  languages, Heathrow's consultation by council (until it closes), who it is for, and questions.

## 2026-11-04 - The district under a tap

- **Planes overhead on the full map**: with the layer on, a tap names the postcode district under it and links its
  planes overhead page, in a small card beside the tap. Only districts with a page get one. Nothing about the tap
  leaves the browser.
- **Energy certificates**: a search for a postcode district or a US ZIP no longer asks for certificates, which are
  listed by full postcode only; the panel says so instead of "temporarily unavailable".

## 2026-11-03 (evening) - Shorter pages

- **How it works** opens with a short version under the approach picture, and each section keeps its heading and
  opening words with the detail one click away: about a third shorter.
- **Planes overhead pages and the Heathrow consultation pack**: each cell shows the busiest band it reaches and draws
  every band as one bar, in the full map's colours, with every count in its label.
- **Bay Area**: each city's routes behind its own expander, and each row on one line.
- **About**: "Who it's for" is one line linking to the front page's list.
- **The sample street report** (Kew) is regenerated: it now gives the CAA's 2025 Heathrow figure, shows the air
  measured nearby, and fits one page again.

## 2026-11-03 - Planes overhead on the full map; Sky Score on LinkedIn

- **Planes overhead on the full map**: a new layer shows how many planes pass overhead a day at every postcode, from
  the busiest airport over it, in four steps (10 to 49, 50 to 99, 100 to 199, 200 or more), for a day flying west, a
  day flying both ways or a day flying east, with postcode districts outlined. Where two airports' planes cross one
  postcode it shows the busier one's count: the two are never added, because each airport's kinds of day are its
  own. Each postcode keeps its own figure, so the narrow strip under a low
  approach shows as it is rather than averaged away over a district. Seven city regions: London, Greater Manchester,
  the West Midlands, West Yorkshire, Bristol, Leicester and Merseyside. It replaces aircraft noise while it is on.

- **Sky Score on LinkedIn**: the company page is linked from the front page's footer, both of the full map's footers
  and the About page's "Get in touch".

- **Air quality nearby, side by side, on the full map**: for a postcode, DEFRA's model for its own 1 km square sits
  beside the nearest Breathe London sensor and DEFRA monitor, one chart per pollutant with the WHO guideline drawn
  through it, so you can see at a glance whether the air is over the guideline and how the measurements compare with
  the model. A key says what each source is (a low-cost sensor's figures are provisional, a monitor's ratified), where
  it stands and for what period.

- **Corrected: the Heathrow comparison says what it compares.** DEFRA's 2021 map against the CAA's 2025 contours: the
  pages called 2025 "a normal year", and `/api/` said 2024's flights were 0.5% below 2019's, which is the CAA's
  summer-day comparison set beside an annual one. They now give the report's own annual figure (2025's flights 2%
  below 2019's) and no longer say Heathrow is the only airport the CAA models. The full map's search descriptions name
  the San Francisco Bay Area, and `/api/` says the quiet score uses DEFRA's map only where DEFRA maps it. The front
  page's answer called DEFRA's aircraft noise figure "measured": it is DEFRA's model, and now says so.

## 2026-11-02 - Planes from Heathrow, council by council, for its consultation; healthcare nearby in every area

- **A page per London council for Heathrow's expansion consultation** (`/planes-overhead/heathrow-consultation/`):
  for each of the 32 councils with a district Heathrow's planes cross, the planes counted over each of its postcode
  districts by the way Heathrow flies, and the borough's noise, air and flood figures, with a link to Heathrow's
  consultation page. Today's flights on today's routes, never a third runway's; Sky Score takes no side. The pages say
  "open until 22 December 2026", then "closed".
- **The planes overhead index is half as long on a phone**: a postcode box, a jump list of councils, and each
  council's districts on one line (16.5 screens to 8.0).
- **The planes pages are easy to reach**: a postcode's planes answer on the front page now links its district's page
  ("Every postcode in TW9, sector by sector") and, while Heathrow's consultation is open, the council-by-council
  pages; each Heathrow district page and the 32 councils' area pages link their own consultation page; and the front
  page's and the map's footers link "Planes overhead". Until now the consultation pages were linked from the planes
  index alone.
- **Booking a demo is clearer on the front page**: the "Data for your business" card leads with a Book a demo button,
  and the page ends on a band, "Bring your own postcodes", with one button. Never in the top bar.
- **Find areas: describe what you want in your own words**, such as "quiet, near a station, under £500k in
  Manchester". It sets the region, price and choices and says what it understood and what it did not; you can adjust
  the choices as before. It is read in your browser: nothing you type is sent or kept.
- **The postcode box suggests places as you type**: council areas, regions and cities it can answer by name.
- **The Bay Area page's city table fits a phone**: three columns (city and county; share of the city on the noise
  map and its airfield; the routes overhead) instead of eight, so nothing scrolls sideways and each city's routes sit
  beside its name. Same facts and wording.
- **Healthcare nearby now answers at once in every UK area we score**, from a snapshot of OpenStreetMap's GP
  surgeries, clinics, pharmacies and hospitals, as London already did. Elsewhere the answer had waited on a live
  service, sometimes for 26 seconds, and often fell back to links.
- **Flight routes from the UK AIP's 29 October cycle** (AIRAC 2026-10-29): no route or procedure moved, only the
  link to one Cardiff chart. No score changed.
- Behind the scenes: search engines now get each area and planes page's place in the site (its breadcrumb) and who
  publishes the site, and `/llms.txt` gives tools that read the web a plain summary of the site and its main pages.
- Behind the scenes: each part of the API now records a line whenever it answers with a server error, so the 1% of
  requests that failed in October (mostly an upstream service we ask on a visitor's behalf being unavailable) can
  be traced to their source. Nothing a visitor typed is recorded with it.

## 2026-11-01 - Each area page links its planes overhead pages; the 2021 noise map measured against 2025

- **Each area page now links the planes overhead pages of the postcode districts it covers**: 72 of the 102 areas
  (Hounslow, for example, links TW3, TW4, TW5, TW7, TW8, TW13, TW14, UB2 and W4). An area with no such page shows
  no section.
- **The COVID-year comparison now uses the CAA's 2025 Heathrow contours** (ERCD Report 2601): DEFRA's 2021 map puts
  the 55 dB Lden area at 75.6 km², the CAA's model of 2025 at 142.4 km² (148.4 for 2024), so DEFRA's map still shows
  about half a normal year's footprint. Updated on the full map, the API page, the methodology and the street
  report. No score changed.
- **The sitemap dates each page by the day its change went live**: two pages had been dated by the day the change
  was written.
- **Postcodes under Heathrow's flight paths now link Heathrow's expansion consultation** in their "Have your say"
  line, on the front page answer and the street report, while it is open (until 22 December 2026). The link leaves
  by itself after that day.
- **Easier to read on a phone**: the notes under each figure on the area and planes overhead pages are now the
  site's usual small print (12 px, from 11 px), and the API page calls its reference docs by one name.

## 2026-10-31 - Planes overhead, a page per postcode district; areas compared in one table

- **The area index at `/area/` now compares each city's council areas in one table**: the Sky Score, its five
  parts and the average price, as each area's own page publishes them. A figure a page does not publish shows as a
  dash. New York's table says its affordability and growth are not comparable with UK scores.

- **464 postcode districts near the ten airports we count now have their own page** at
  `/planes-overhead/<district>/`, with how many planes pass over each sector's postcodes on a day the airport flies
  west, both ways, or east, in bands (100 or more a day, 10 to 99, under 10), and a box to check one postcode. An
  index at `/planes-overhead/` lists them, and they have their own sitemap. Counted from community flight tracking,
  January to August 2026, checked against the CAA's monthly totals.

## 2026-10-30 - Book a demo

- **Businesses can book a 30-minute demo call**, from the pricing page, the API page, beside the live API demo's
  answer, and from the front page, under "Who it is for". We go through your own postcodes with you. Bookings are taken on Calendly, a US scheduling service: the
  privacy policy (sections 2a and 4) says what it receives, and the dated notice is on the changes page.

## 2026-10-29 - The Bay Area in the API; every figure says where it came from; newer crime figures

- **The API now scores the San Francisco Bay Area's 50 cities**, asked by name (`city=bayarea&borough=Palo Alto`)
  or by ZIP. A ZIP is scored as the city where half or more of its 2020 residents live, and the answer says the
  shares ("71% of ZIP 94010's 2020 residents live in Burlingame; 26% in Hillsborough"); a ZIP with no such city is
  not scored. The site keeps showing the Bay Area as facts, with no score, until its own release.
- **The provenance and crime changes of 23 October are live**: every figure the API returns names its source,
  method and period, and crime is on ONS's year to June 2026 (eight scores moved, each by 0.1).
- **The FAA's routes for 29 October (cycle 2611).** Only Oakland's changed: three procedures re-issued under new
  numbers (CNDEL6, HUSSH3, KATFH4) and four withdrawn (SALAD5, SKYL1, SLNT3, QUAKE2). No score moved.

## 2026-10-27 - Planes overhead, for every postcode we cover

- **How many planes pass overhead**, in the answer for a postcode: on an average day of each kind, January to
  August 2026, from each of ten airports whose tracking matches the CAA's own monthly totals (Heathrow, Gatwick,
  London City, Luton, Stansted, Manchester, Birmingham, East Midlands, Bristol and Leeds Bradford). Three figures for
  each airport, because planes land and take off into the wind: on days it flies west, on days it flies east, and
  on days it uses both. Kew, under Heathrow's arrivals, gets about 310 on a day Heathrow flies west and about 4 on a
  day it flies east.
- **Overhead** means more than halfway up the sky (48.5 degrees or more) and below 7,000 ft, the CAA's definition of
  an overflight, counted from community flight tracking (adsb.lol) and measured from the ground under each plane.
- **On the edge of a flight path**, where a few metres decide whether a plane counts as overhead, the answer gives the
  fewest and the most within 100 metres instead of one figure. Where flying we cannot count (airfields, helicopters,
  airports whose tracking does not match official figures) is a large part of what passes over, the answer says so.
- **How it is counted**, and what it leaves out, is a new section of How it works. The counts are open data under the
  Open Database License (ODbL).

## 2026-10-26 - See a plane come in, on How it works

- **A picture you can fly**, high on How it works: a slice of London from Westminster to Heathrow, seen from the
  south, along the line planes follow when they land from the east. Drag the round handle under the plane, or the
  slider, or press Fly it, to bring one plane in on its 3 degree glide path; behind it each building turns the colour of
  its yearly average aircraft noise from DEFRA's map (49-51 dB at Battersea, 57-63 dB by Hounslow), and the readout
  says how high the plane is and what is below. Its credits stay in sight under it. It works by keyboard and with a
  screen reader, and nothing moves on its own for anyone who has asked for reduced motion.
- **Links to each part of How it works**, under its opening words, as on the About page.

## 2026-10-25 - The talk handout, shorter and plainer

- **"How Sky Score works", the talk handout**, now covers the API's optional assistant in one line: its question
  and the score's numbers are processed by Amazon in Virginia, in the United States, the only part of Sky Score
  outside the UK, with a link to the privacy policy. The longer part on how the assistant was built, and the history
  of features removed in May, are gone. 18 pages; its PDF is regenerated.
- **The companion handout on the checks is withdrawn**: no longer published at any address.

## 2026-10-24 - What you can hold us to; how it grew; talks and demos

- **"What you can hold us to"** on the About page: every figure has a source; our own figures (the score, the
  Quiet Skies estimate) say so; nothing is made up, and no number is invented by an AI; no cookies and no account.
  Under it, the organisations the figures come from, linked to each one's licence on How it works.
- **The About page tells how Sky Score grew**, month by month from March 2026: the first map and the AWS hackathon
  entry, with a link to the three-minute film; Sky Score Radar, the 3D prototype you can still try; data first in
  May; the iPhone app; the city regions beyond London; flight paths redrawn from the UK AIP; the Bay Area and the
  air measured nearby. The film opens on YouTube only when you choose to watch it: nothing from YouTube loads with
  the page.
- **The About page's letter is shorter**, and says no property site puts all four (aircraft, road, air, flood) in
  front of the person deciding where to live.
- **"How Sky Score works", the talk handout**, no longer has a part on how it was built, points to the pricing page
  for prices, and credits each dataset's own licence (the UK flight routes come from the UK AIP, not the Open
  Government Licence). Its PDF is regenerated. The companion handout on the checks is no longer listed on /talks/.
- **"Talks and demos"** now lists the live demo at Deen Developers' first Build Night (July) and the London Geo
  Meetup talk (October) beside AI Tinkerers London.
- **Clicks on the film and the prototype are counted**, as two named events and nothing about the visitor, to learn
  whether anyone watches.

## 2026-10-23 - Who is behind Sky Score; the answer first; a menu on phones

- **Crime figures are now ONS's year to June 2026** (live 29 October), one quarter newer. Most areas
  move by a few offences per 1,000 residents; eight overall scores change, each by 0.1.
- **An About page** (`/about/`): who Sky Score is for, why it was built and by whom, the questions people have
  asked about it at talks, and the talks themselves. Linked from every page's top bar and footer.
- **The front page opens on an answer**: a street in Kew under Heathrow's arrivals, labelled as an example, so
  you see what Sky Score tells you before you type your own postcode ("Check yours").
- **A Menu button on phones**: the top bar's six links had stopped fitting beside the name and wrapped into three
  rows; on a phone they now open from one Menu button.
- **Searching "Nottingham" or "Greater Norwich"** now says they are scored through the API but not drawn on the map
  yet, and names their council areas, which do open; it used to say the place was not found.
- **Staten Island's note on the full map** now names the Newark departure that crosses its north-west a few
  kilometres after take-off; it had said the borough was well away from flight paths.
- **The About page links to each of its sections** from the top, and the front page's "Our story" opens on why it
  was built. **How it works** now says plainly that the figures are for the postcode near ground level, not for
  your floor: road noise and traffic pollution can differ on an upper floor.
- Fixed on the way: the front page's "Search a postcode" link now works while Find areas is open; the "How it
  works" page marks itself in the top bar; "Its figures" in an answer is now a full-size touch target.
- **For developers and AI agents: DEFRA's and the Environment Agency's figures are called modelled, not measured.**
  Their noise, air and flood maps are worked out by models, as How it works already told readers; the API page,
  the API reference and the MCP server's environment tool had called them measured. The environment tool also no
  longer promises a flood value it never returned. No field, value or score changes.
- **For developers and AI agents: every figure the API returns says where it came from** (live 29 October).
  A new `provenance` block names, for each value, the source that answered, how that source made it (modelled,
  an official statistic, our own estimate...), and for what period; `sourceIndex` gives each source's publisher,
  dataset and licence. Nothing already in a response changes.

## 2026-10-22 - How a score is worked out; fixes from the week's audit

- **House prices are now August 2026's** (HM Land Registry's index; inflation 3.3%, ONS). Most balanced scores do
  not move and none moves by more than 0.1; the investor view, the only one that weights price growth, moves more.
- **A plain-English page on how a score is worked out** (`/how-it-works/`): one council area taken apart (each
  score times its weight, adding up to its overall score), the eight views' weights, which figure is official
  data and which is ours, every source's credit, and what none of it can tell you. Linked from the front page's
  answer and every footer. Its figures come from the scoring engine, so they cannot drift from the API.
- **"Have your say" points to the airport whose route passes you**, not simply the nearest airport: Battersea,
  under Heathrow's approach, was offered London City's pages.
- **Sold-price rows show the whole address again**: the new "leasehold flat, not a standard sale" labels had
  pushed it out of a one-line cell.
- Smaller fixes: the map's air readings lay out name and distance clearly, with their credits in the panel's
  link colour; the site's own focus ring on every brand link and area page; the copy button tells a phone or a
  Mac user the right way to copy; a long command no longer scrolls the API page sideways on a small phone.

## 2026-10-20 - Sold prices say what kind of sale it was

- **Each sale on the full map's sold-prices list now gives its tenure and flat**: "leasehold flat · FLAT 2, THE
  CAFE, 2 STATION PARADE" where it read "flat · THE CAFE, 2 STATION PARADE", so two flats in one building no
  longer look like one address.
- **A home sold outside Land Registry's standard category says so**: "leasehold flat, not a standard sale", with a
  note on what that covers (repossessions, sales to companies, buy-to-lets bought with a mortgage). Sky Score's price
  figures already leave such sales out; the list showed them as ordinary sales. Shops and other property stay
  "not a home".

## 2026-10-19 - "Sky Score" goes home everywhere; where to have your say; reporting a figure

- **The "Sky Score" name links back to the front page on every page**, now including the full map and the API
  demo page, which did not. A test finds every page and fails on any that misses it.
- **Have your say.** For a postcode whose nearest airport is Heathrow or London City, the front page and the street
  report link to that airport's noise contact and flight-tracking pages and to the CAA's airspace change portal.
  Only links checked live are shown; other airports get none until their pages have been checked.
- **Spotted something wrong?** The front page and the street report now offer what the map already did: an
  email to support with the postcode in the subject.

## 2026-10-19 - A developers' section on the front page; the map's measured air laid out clearly

- **For developers:** a dark section on the front page with two requests to paste, each with a Copy button:
  a postcode's score (with a free key; the page shows only a placeholder) and the noise and air figures at a
  point, which need no key. Links to the key sign-up, the docs and the full API reference.
- **The full map's measured air reads clearly:** the section now comes after "Additional insights" (whose Air
  Quality card is DEFRA's modelled council-area figure), says so in one line, and lists the sensor and the
  monitor as rows, name and distance first, then what each is and what it read, with the credits on their
  own line. The same words as the front page, laid out for the panel.

## 2026-10-19 - The front page says where it covers

- **"Which places does it cover?"** under the search opens the list of every region the search answers for,
  with its council areas: the 13 UK city regions (Cardiff, Nottingham and Greater Norwich among them, which the
  map's city buttons never named), plus New York's boroughs and the Bay Area's cities (facts only). A visitor
  no longer has to search to find out.
- **Generated from the API's own list of cities**, never typed, and checked on every commit to add up to the
  page's "97 council areas in 13 UK city regions".

## 2026-10-19 - Sold prices say what was sold

- **Each sale on the full map's sold-prices list now names the kind of property**: flat, terraced, semi-detached or
  detached house. A sale Land Registry records as another kind of property, such as a shop or its lease, reads
  "not a home", with a note under the list. At TW9 3PZ a £20,000 sale at 16 Station Parade had sat beside
  £1.2m-£1.5m flats with nothing to tell them apart.
- **No score moves.** Sky Score's price figures already used Land Registry's standard category of sales only,
  which leaves these out.

## 2026-10-19 - Air measured nearby, on the front page and in the street report

- **Deployed and checked against the live site** (19 Oct): every page and data file matches what was released,
  and the site and the API agree on every score. Shown, never scored: the score and its methodology are unchanged.
- **London: the nearest Breathe London sensor.** A postcode's answer names the nearest of London's low-cost
  air sensors within 5 km, with its type (background, roadside or kerbside), its distance from the kerb, and its
  nitrogen dioxide and fine-particle averages over the last 12 whole months, beside DEFRA's background figure.
  A sensor by a road can read higher than DEFRA's 1 km average, and the answer says why. The figures are
  provisional (the network recalibrates them), and a sensor file more than 45 days past its period is not shown.
- **Every city: the nearest official monitor.** DEFRA's reference monitor within 5 km, with its type and its
  ratified annual average for the same year as the background figure. In London both lines can appear.
- **Beyond 5 km nothing is said**, never "no monitor nearby": the files hold only sensors and monitors with
  readings for at least 75% of the hours in their period, so a nearer one may exist and have been left out.
- **Each reading carries its publisher's credit**, word for word and linked. The paid PDF report carries the same
  lines, from the same functions.
- **The full map too** (same day): a postcode search on `/map/` shows an "Air measured nearby" section in the
  panel, from the same functions, for every UK postcode with a sensor or monitor in reach. New York has none.

## 2026-10-17 - New York's aircraft estimate, counted over the right months (methodology 5.7)

- **Deployed and checked against the live site**: every page, data file and area page matches what was released,
  and the API reports methodology 5.7.
- **New York's runway use is now counted over January to July**, the months its airports' noise monitors cover,
  not July and August. Summer winds favour different runways, so the estimate had read the streets north-west of
  JFK (Howard Beach, 150th and 165th Avenues) 2 to 3 points quieter than the monitors there measure; they now
  agree to within a point.
- **A runway's flight line now stops 15 km out.** Counted over the winter, JFK's north-west departures became
  busy enough to score, and an endless straight line from that runway pointed at Lower Manhattan, 19 km away,
  where aircraft have long since turned and the US Department of Transportation's noise map shows nothing.
  Without the limit, the West Village to Times Square would have read 3 to 4 points louder.
- **Queens' aircraft noise band moves from high to severe** (its figure is 1.44, just under the 1.5 boundary,
  and borough bands round towards the louder side), so its Sky Score goes from 5.0 to 4.4. The other four
  boroughs keep their bands. Nothing in the UK changes, and the Bay Area's fit is unchanged.
- **The project's working notes for future sessions were cut from 272 KB to 18 KB**, with the detail moved,
  unchanged, into topic files.

## 2026-10-16 (late) - Live: New York's fitted figures and the audit fixes

- **Deployed and checked against the live site**: New York's aircraft figures fitted to its airports' monitors,
  the stricter "avoid aircraft noise", the landscape map and the rest of tonight's fixes. Every page, data file
  and area page matches what was released, and the API and the site agree.
- **Wide but short screens now get the phone layout**: a phone on its side over 900 px wide had the desktop
  layout, with its buttons piled over the map; every area is visible now.
- **Seven of the eight smaller items left from the 9 October review** (the API reference's second landmark needs a
  change to how Swagger draws it, and stays open): among them the street report's check, which now asks you
  to compare every figure on a copy, and "Nearest airport" no longer saying "on the map" for Gatwick, whose
  routes the map does not draw.
- **Two more Bay Area inputs gathered** (house-price trend by county, rail stations), not yet shown.

## 2026-10-16 (night) - The weekly audit, and what it fixed

- **"Avoid aircraft noise" in Find areas no longer offers areas a flight route crosses.** It used the council
  area's noise band alone, so it suggested Bexley, under London City's final approach, and five boroughs with
  London City departures across them. It now also needs no route on the map crossing the area: London's list
  went from 13 areas to 4.
- **On a phone held sideways, the full map no longer hides each city's north under the search card.** The map
  now fits the part of the screen the card leaves clear: 12 London boroughs and 32 Bay Area cities had been
  covered. Smaller, but every area can be seen and tapped.
- **Find areas works better with a keyboard and a screen reader**: the skip link lands on the open tab, the
  area card stays inside its tab, and the card and the count are no longer read out twice or at every step.
  Areas that fit are outlined on top of the noise picture rather than tinted beneath it.
- **New York's borough bands round to the louder side**, so no borough reads quieter than its own estimate
  (Brooklyn moderate-high, Staten Island low-moderate). Its legend and borough notes now describe the method
  and the places the routes actually pass.
- **Housekeeping:** the 3D prototype's modules carry integrity hashes; the flight-archive scripts run under a
  current Python and survive a corrupt or oversized file; the AWS account number is out of the documents.
  Found and not yet fixed: on wide-but-short screens the desktop layout piles its controls over the map.

## 2026-10-16 (evening) - New York's aircraft figures are fitted to its airports' noise monitors (v5.6, built, not yet live)

- **New York now scores aircraft noise the way the Bay Area does**, on Bill's decision the same day: from the
  FAA's published routes of the runways actually flown (counted from flight tracks), with each airport's size
  and the route weight fitted to the Port Authority's own noise monitors. The old hand-drawn corridors read
  quieter than measured at 15 of 17 JFK monitors; the fitted estimate reads louder than the monitors on average
  at all four airports (1.25 to 1.70 points of error on monitors held out at JFK, LaGuardia and Teterboro).
- **The borough figures follow, from where people live.** Each borough's band is the fitted estimate averaged
  over its residents (2020 ZIP areas, Census population), rounded to the louder band so no borough reads
  quieter than its own estimate: Queens moves from the loudest band to the next, Brooklyn one band quieter,
  the Bronx (under LaGuardia's approach) and Staten Island one band louder. Manhattan is unchanged. No UK
  figure moves.
- **The full map draws the routes it scores**, and the map and the API agree to the decimal at 713 points across
  the city and every New York neighbourhood, checked on every commit.
- **Stated limitation:** the runway count covers July and August, so a direction JFK flies mostly in other
  seasons (north-west, over Howard Beach) reads 2 to 3 points quieter than the monitors there. Counting the same
  months as the monitors is the next step.

## 2026-10-16 - "Postcodes, not addresses" is live everywhere, and July's flight count passes 14 of 15 airports

- **The wording correction reached every other place the figures are described** (`f9e26ef`): 93 area pages,
  the API reference, the `/talks/` write-up and its PDF, METHODOLOGY, README and EXPANSION now say the
  road-noise, flood and station shares are over postcodes. No figure moved. Deployed and checked from the
  origin: 35 pages, 38 data files and 103 area pages match the source, and Camden's live page reads "share of
  postcodes".
- **How often planes pass: July 2026 passes 14 of the 15 UK airports** against the CAA's July figures (August
  passed 12), so August was not luck. Liverpool (95.9%) and Norwich (96.1%) now clear the floor; Teesside
  (87.8%) is short in both months, much of its training traffic carrying no transponder that community
  receivers hear. The feed had one 30-minute outage (11 July). East Midlands again fits only without its
  training circuits (98.7%; 112.5% with them), and Cardiff only with them, as in August. Nothing derived from
  the tracks is published yet.
- **The Bay Area's scored release has started**, with the five decisions in ROADMAP accepted. Its first gate
  is the noise estimate, which must not read quieter than measured airport monitors before any Bay Area
  score is published. **Measured the same day and built into the scoring engine (not yet served):** today's
  method read San Jose 2.3 points quieter than its monitors; scoring only the runways actually flown (counted
  from flight tracks), each airport as the main one for its own area, and a route weight refitted on these
  normal-year monitors brings SFO to 1.43 and San Jose to 1.06 points of error on monitors held out of the
  fit, neither reading quieter. A new blocking check holds it to the monitors. No UK or New York score moves.
- **New York measured the same way, and its published aircraft figure is too optimistic near JFK.** Against
  the Port Authority's own monitors, the Quiet Skies New York shows today reads quieter than measured at 15 of
  17 JFK monitors, by 2.4 points on average (29 monitors placed and checked against the streets they are on). The same method as the Bay Area's, fitted here, reads none of the
  four airports quieter than measured. Bill decided the same evening to fix it; that is a release still to come.
- **The US yardstick is now the fuller measurement.** SFO publishes two readings for every monitor: the
  conventional one, and ANEEM, which also counts the quieter aircraft events. Near SFO, at Millbrae and
  Burlingame, the conventional figure missed up to 9.5 dB. Fitted to ANEEM, the Bay Area estimate's error on
  monitors held out of the fit falls from 1.43 to 0.96 points at SFO, still never reading quieter than measured.

## 2026-10-15 - "Find areas" is live, and the flight count passes its first month

**On the front page, a visitor can now ask which council areas fit** a region, a budget, and
what they want to avoid (aircraft noise, busy roads, flood risk, poor air) or be near (a
station, good schools). Built on 14 Oct after "what are you looking for?" came up at LGM #6;
asking people to choose a persona was measured first and rejected, because it moves every
area's score together rather than changing the order. Released on Bill's "make it live if
it's accurate", which was checked before release, not assumed:

- **Its answers:** a separate Python recompute, from the published open-data CSV and the
  thresholds written out by hand, matched the page's list on six combinations, names and
  order (London under £600,000 with no aircraft noise and a station nearby: 6 of 33, Sutton
  first). Run again on the live site after release, with the same result.
- **Its sentences:** three were not true, and were fixed in the release. The road-noise,
  flood and station figures are shares of postcodes, not of addresses (the council card on
  the front page said "addresses" too). The council-level aircraft band is estimated from
  the distance to the airport and its routes, scaled by the size of its DEFRA noise map; it
  is not built from the published flight routes, and now says it is an estimate. And the
  flood figure covers rivers and the sea, not surface water, which it now says.
- **The same correction everywhere else the figures are described:** 93 area pages (their
  road-noise and flood rows), the API reference's description of the environment score, the
  public write-up at `/talks/` and its PDF, METHODOLOGY, README and EXPANSION all said
  "addresses" for shares measured over postcodes. All now say postcodes; no figure moved.
  (The full map and the open-data page already said postcodes.)
- The conditions are the map's own band cuts, held there by a test; a figure an area does
  not publish is "might fit", never a pass. A code review before release fixed five
  defects (keyboard focus, a shared link, a race with the map), each with a check.

**How often planes pass: the counting passes its first month.** Nothing is published yet.
Community flight tracking (adsb.lol, ODbL) was counted for every day of August 2026 and
compared with the CAA's own August figures: 12 of the 15 UK airports we draw are within
95-105% of the official count (Heathrow 98.8%). Liverpool is just short; Teesside and
Norwich are short because much of their training traffic carries no transponder that
community receivers hear. Two things had to be found first:

- **The tracking archive has outages:** 6 of 31 August days lost hours, in the UK and the
  US at once, one of them thinned to about 5% with no gap at all. Each day's feed is now
  checked against the same local time on nearby days, and an outage day is left out.
- **Training circuits count as two movements** in the CAA's definitions, but airports
  report them unevenly: Cardiff's return includes them, East Midlands' evidently does not
  (one airliner flew 32 circuits there on 7 August, against 62 training movements in the
  CAA's whole month). An airport passes when one reading fits at both ends.

A code review the same evening found that the first circuit rule could pass an airport
missing a fifth of its flights, and that a clock change would have read as an outage; both
are fixed, each with a test shown to fail without the fix. July 2026 is being counted as the
second month.

## 2026-10-13 (evening) - a visitor the map does not cover can say where it should go next

On the front page, a count rather than a form (Bill asked for a way to engage visitors from
places the map does not reach). Deployed the same evening (Bill's call: the demo search never
shows it) and verified on the live site with the real counting module, the sends held in the
browser so nothing was counted.

- **An uncovered UK postcode** (EX1 1HS) now ends "Want Exeter on the map? Count my vote".
  The vote is one GoatCounter event carrying the council area postcodes.io returned, never
  the postcode (the 11 Oct fix keeps postcodes out of analytics).
- **A search that finds nothing** ("Paris") or a US ZIP outside the Bay Area offers a fixed
  list of countries, the United States chosen for a ZIP. No free text: a box would let people
  type addresses into analytics. Nothing is sent until a country is chosen.
- Once per place per page view; the button says "Thank you", never "counted" (an opted-out
  browser sends nothing and the page cannot tell), and keeps keyboard focus.
- No email address is asked for: "tell me when it is covered" waits for verified signup
  (audit I17) and the ICO fee. The counts are measured demand for EXPANSION.md.
- Eight new checks in `tests/front-page.mjs`, red when the postcode is sent instead of the
  council area and when an old vote offer is left under a new answer.
- **Where the votes are read:** the GoatCounter dashboard, as events whose paths start `want/`
  (`want/uk/exeter`, `want/country/fr`); type `want` in its path filter. Nothing is stored
  anywhere else. A reload can vote again, so the counts are a demand signal, not a poll.

## 2026-10-13 (later) - DEFRA's reference monitors, held for the Breathe London release

Step 2 of ROADMAP's Breathe London plan, the half that needs no key. Nothing on
the site reads it yet: it ships with the Breathe London line, so London is not
the only city with a measured air-quality figure.

- **`data/aurn-sites.json`**, from `scripts/fetch_aurn.py --fetch`: DEFRA's AURN
  reference monitors, each site's annual NO2 and PM2.5 mean, from DEFRA's own
  openair summary files (OGL). 164 sites for 2024: 146 with NO2, 103 with PM2.5.
- **The year is the PCM year (2024), not the newest summary (2025).** DEFRA
  calibrates its modelled background maps against AURN measurements of the same
  year, so the two compare like with like, and the check reds the day air
  quality rolls until the file is re-fetched.
- **Only ratified means on at least 75% of the year's hours** (Bill, 13 Oct). A
  site that closed during the year counts as ratified to its closing day: all
  five 2024 rows "ratified" short of 31 December were closures.
- **`--check` is a blocking preflight stage** with a per-city floor: a usable
  site inside every covered city's boundary, or a declared reason. Its first run
  found that **Greater Norwich has no NO2 site clearing the floor** (Norwich
  Lakenfields recorded NO2 for 64% of 2024's hours; its PM2.5 rests on 98%), so
  the floor is "either pollutant", and the line that shows the file will need a
  distance scope: the nearest NO2 that clears it is 77 km away.
- UK-AIR's attribution is held word for word ("licenced", their spelling), and
  `--verify` (advisory) re-derives the file from DEFRA's raw R files.

## 2026-10-13 - two things a talk audience would have seen

Found re-reading the LGM #6 demo from the live site. Each carries a check
proven red on the old code.

- **The full map named the airport twice: "Nearest flight path: LHR LHR 27R
  final approach".** Every flight-path name already starts with its code (all
  111 records), and the row put the code in front again. Every city has shown
  it since the routes came from the AIP (26 Sep), and New York always had. The
  row now prints the name, adding the code only to a name that lacks it.
- **The front page's coverage card said "97 council areas across England and
  Wales".** That reads as the whole of both countries. It now uses the one
  coverage sentence (12 Oct): "97 council areas in 13 UK city regions, New
  York's 5 boroughs and 50 Bay Area cities", with the region count recounted
  from the open-data file like the other three numbers.

## 2026-10-12 (afternoon) - the free report reads on a phone, and four of the 9 Oct audit's Minors

Each fix carries a check proven red on the old code.

- **The free street report reflows on a phone (audit I-6, WCAG 1.4.10; Bill
  chose "reflow it").** It was a fixed 794 px A4 page in a sideways scroller,
  so on a phone every line ran off the edge. Below A4 width the frame is fluid,
  and under 600 px the free copy reads top to bottom: two figure tiles a row,
  larger type, the routes as a list whose lines carry their column's heading
  ("Height: about 1,800 ft"), and the map kept legible in a scroller of its
  own, opened on the postcode's pin. The paid PDF is not touched.
- **`/map/?city=constructor` no longer breaks the full map (M-1).** A prototype
  name passed the city lookup as a "city"; `Object.hasOwn` in the deep-link
  reader and in `cityOf()`.
- **One date on the whole free copy (M-6).** Made late in the evening, its
  "Prepared" date followed the local clock and could say the 10th while its
  watermark, reference and check link said the 9th.
- **A station 995 m away reads "1.0 km", not "1000 m" (M-7).**
- **The deploy-drift check compares every file under `js/` (M-9).** It named
  five by hand and missed three that are deployed, `js/count.mjs` among them.

## 2026-10-12 - council-area figures re-measured at ONS's grid references

The 11 Oct re-placing reached the per-postcode tables; this carries it into the
council-area figures, which had been planned for the mid-October air-quality
update. DEFRA has not published its 2025 grids yet, so this is on 2024 and the
2025 update will repeat the steps (Bill's call, the same trade as 1 Oct).

- **231 values move, all small.** Road-noise share over WHO's guideline on 77
  areas (largest Calderdale 57.9% -> 58.7%), flood share on 51 (largest Bradford
  1.34% -> 1.54%), transport and healthcare shares by 0.1 on 26, and NO2, PM2.5
  and the WHO ratio by 0.1 or less on 3. **One label changes:** Bradford's road
  noise, low -> moderate.
- **19 of 816 area/persona scores move, each by 0.1**; under `balanced`, three:
  Stockport 5.1 -> 5.0, Broxtowe 6.4 -> 6.5, Leeds 5.7 -> 5.8. 16 of 102 area
  pages change.
- **METHODOLOGY s6 re-derived:** Wandsworth's road share 58.8 -> 58.3 and flood
  2.11 -> 2.08; `env` 6.185 -> 6.209, so neither it (6.2) nor the score moves.
- **Per-postcode air quality:** 2,860 of 1,797,567 live postcodes change 1 km
  square; NO2 changes for 2,595 (median 0.5 ug/m3, at most 6.2), PM2.5 for 1,802
  (median 0.1). **Live since the same afternoon:** Bill re-ran
  `load_defra_air_quality.py --live-only` after the noise reload (1,797,567
  postcodes written).
- **The re-placing is complete.** `remove_lost_readings.py --apply` removed
  6,585 stale fields (3,047 old road readings, 3,522 old "below 40 dB" bounds,
  16 old aircraft cells), exactly the dry run's count. Only the first and the
  last were visible, because the API shows a reading in preference to a bound:
  AL2 3FS read 47.4 dB where DEFRA, at ONS's position, records below 40 dB, and
  16 postcodes kept an aircraft cell the site had already dropped. Verified on
  the live API.

## 2026-10-11 (evening) - is the data true to the area?

A spot-check of the live API against each publisher at 21 postcodes in 11
cities: air quality matched DEFRA's 2024 grid at 21 of 21, every postcode
landed in ONS's council, road noise matched DEFRA's own service at 17 of 21.
Three fixes followed, each with a check proven red on the old code.

- **London's neighbourhood prices come from HM Land Registry now.** Its 134
  neighbourhoods were hand-written: round prices with no source or date
  (Chelsea read GBP 1.2m; 2025's sales in SW3 give 1.5m) and crime ratings no
  published figure supports. London is generated like the other nine cities:
  221 postcode districts, each named from a label checked against the House of
  Commons Library's area names, and its ranking now says price leads it.
- **A council area's card names the routes the map does not draw (audit M-4).**
  Trafford read "None of the routes on this map crosses it" under Manchester's
  departures, which are published only as charts.
- **Noise is read where ONS puts the postcode.** Every reading was taken at a
  conversion of the postcode's latitude and longitude, a median 1.75 m from
  ONS's own grid reference: on DEFRA's 10 m road map that is the next cell for
  one postcode in five, which can differ by 10 dB beside a busy road. The
  scripts now use the grid reference (`scripts/postcode_grid.py`), a test keeps
  every script to it, and the per-postcode tables are reloaded (Bill ran the
  reloads on 12 Oct; see that entry).

Plans for Breathe London, address-level readings from Ordnance Survey's open
data, and a scored Bay Area panel are in ROADMAP; none is built.

## 2026-10-11 - seven of the 9 Oct audit's eight Importants, closed and deployed

Every fix carries a check proven red on the old code; three full preflights
`RESULT: PASS`; each deploy verified from the origin (every changed file
hash-equal live, drift 32 pages / 38 data / 103 area) and in a browser on the
live site. Details per row in `AUDIT_REPORT_2026-10-09.md`.

- **No visitor's postcode reaches analytics (I-1).** GoatCounter's script sent
  every page's query string (`?postcode=...`) with each hit, a literal no
  setting reaches. The pages now count through our own `js/count.mjs`: path,
  title as served, referrer without its query, screen size, and on a page view
  the three `utm_*` campaign tags alone. Nothing loads from `gc.zgo.at`;
  SUBPROCESSORS row 17 is removed, and the 13 Sep audit's M6 (a third-party
  script on the key-minting demo page) closes with it. The first deploy dropped
  the campaign tags as well, which broke the outreach UTM convention for an
  evening; found sweeping the docs and fixed the same day.
- **An embedded badge for an uncovered postcode is an image again (I-2).**
  CloudFront maps origin 403 alone to the 404 page: the bucket cannot answer 404,
  so that entry only ever replaced the badge's own "Not covered" SVG.
- **Front-page searches no longer overwrite each other (I-3).**
- **The full map on a phone has a way back (I-4)**: its "More" links the same 16
  places as the desktop footer, the front page first.
- **Howard Beach is no longer told "Not under a final approach" (I-5).** A
  runway with no glide angle on record (JFK 13R and others) is said to be a gap.
- **Focus rings and EPC band letters reach WCAG AA (I-7, I-8).** The focus-ring
  test now finds every served page itself, and found a third holder: the map's
  ranking rows.

## 2026-09-19 - the held frontend deploys, and the runbook that would have broken it

**The three surfaces held on 18 Sep went out together** - `index.html`,
`data/stations.json`, `data/uk-locator.json` - on a preflight of 45 blocking
stages, `RESULT: PASS`, no stage skipped. Verified from the ORIGIN, never from
an exit code: three hash-MATCHes, `stations.json` answering **200 where it
answered 403** (it had never existed at the origin), both carrying `no-cache`,
both CloudFront invalidations reaching **Completed**, `check_deploy_drift.sh`
**134 of 134** (16 pages, 18 data files, 100 area pages), `cache-control: 11 of
11`, all 20 precached assets present. A live search drove every city against
the deployed site: Manchester renders 4 stations (Market Street, Piccadilly
Gardens), London renders Clapham Junction.

**The documented order was backwards, and not harmlessly.** ROADMAP twice, and
the 18 Sep memory, said `python scripts/make.py web-deploy data-deploy`.
`web-deploy` uploads AND INVALIDATES `index.html`, which carries **5**
references to `stations.json` and **0** inline `_STATIONS` arrays - so
web-first would have put a page that needs the file live *before* the file
existed at the origin at all, and every search would have read "station list
could not be loaded" until `data-deploy` caught up. Reversed there is **no
window**: the page that was live carries the inverse (10 arrays, 0 references)
and ignores the new file until the new page lands. `make.py` honours argument
order - confirmed with `--dry-run` before the run, not assumed. The locator is
a genuine wash either way (live `viewBox` `0 0 130 168` against the new file's
`0 0 130 148`), and it is a decoration with a graceful fallback.

**The reasoning was already right in the Makefile's own `stations.json`
comment while the command sat inverted in three holders** - mirror drift
between a comment and a runbook, and the Makefile was the holder nobody was
reading. Corrected in ROADMAP (both runnable commands), the Makefile comment,
CLAUDE.md and two memory files. `web-deploy-all` (Makefile:480) still lists
`web-deploy` before `data-deploy` and carries the same latent hazard - benign
only while `stations.json` already exists at the origin - and is left for its
own change, because `tests/test_make_runner.py` parses that file on every
preflight.

**`check_deploy_drift.sh`'s data floor was raised 17 -> 18.** It had sat one
BELOW reality since `stations.json` joined on 18 Sep, and a floor that trails
the real count cannot notice what it exists to notice: at 17, the file could
have been dropped from `data-deploy` and the pass would have compared 17 files
and reported agreement. Raise the floor with the target, not after an incident.

## 2026-09-18 (evening) - mobile tooling audit: 11 -> 7, the rest upstream-pinned

Every open Dependabot alert (26) was in `mobile/` - the Capacitor CLI, the
icon generator and fastlane, none of which ships to a user. `npm audit fix`
in `mobile/` pruned 189 orphaned lockfile entries and lifted
`brace-expansion`, `minimatch` and `tmp`; `npm run sync` (web copy + `cap
sync`) still runs, and the web copy derives 18 data files including the new
`stations.json`. The remaining 7, `tar` and `sharp` among them, all sit
inside `@capacitor/assets@3.0.5` (the latest), which pins `sharp 0.32.6`
exactly; accepted and recorded in SECURITY.md, revisited at each native
release. PR #4 closed as superseded (its lockfile has been on `master` since
May); PR #14 is made redundant by the same lockfile change.

## 2026-09-18 (later) - stations leave index.html; a TfL outage lists NaPTAN under the notice

**Cut 1 of the `index.html` data extraction.** The eleven `<CITY>_STATIONS`
constants - 1,390 NaPTAN stations, 92 KB inside a `no-cache` page re-sent on
every deploy - are `data/stations.json`, keyed by city. The page fetches it on
search intent exactly as it fetches the aircraft-quiet files (`ensureStations`
beside `ensureAircraftQuiet` on both result paths, 6 s cap), not via
`SHELL_ASSETS`, and `renderNaptanStations()` gained a not-loaded state that
renders its own sentence, so a slow network cannot become "no station near
this postcode". `build_city_stations.py --write` writes the file (skipping the
two API-only cities, read by AST from `BACKEND_ONLY_CITIES`' one holder);
`tests/test_station_lists.py` reads it; `make data-deploy` uploads it. The
extraction was proven byte-identical to a rebuild from NaPTAN. Page 933 -> 841
KB. Measured first: the page is 233 KB brotli and FCP is already 1.1 s since the
d3 move, so the remaining cuts (neighbourhoods, borough inputs) buy cache
granularity rather than first paint and keep their own day (ROADMAP row).
**Deploy `data/stations.json` WITH `index.html`.**

**A TfL outage now lists NaPTAN stations under the notice.**

Until now a total `/transport` failure (5xx, or a stall past the page's 8 s
deadline) showed a London reader "Live transport data is temporarily
unavailable" and NO stations - while 708 London NaPTAN stations sat in
memory, and the fetch's own catch block claimed a fallback to them that the
renderer never performed. The partial outage (`lineStatusAvailable: false`)
already listed the stations it got under a notice denying the false
reading, and the ten non-London cities already list NaPTAN under its own
source line; a total outage is the same situation minus TfL's rows. It now
renders the notice FIRST ("...so line status was not checked. The stations
below come from the national NaPTAN register instead.") and the four nearest
NaPTAN stations beneath it. `tests/failure-path.mjs` asserts the intent it
used to assert as "no station name at all" on the DOM instead: notice first,
zero TfL-shaped rows, NaPTAN rows with the source named - proven red against
the old page. Found by `uk-city-panel.mjs` going red on a cold `/transport`
invocation (4.2 s before TfL was asked); that gate now warms the Lambda once
before its London case.

## 2026-09-18 - runbooks that read the source, and a coverage field for the extension

No score moves. Five operational changes, each replacing something retyped,
hand-placed or prose-matched with something derived:

- **`/v1/environment` publishes `aircraftQuietCoverage`** (`measured` /
  `city` / `outside`), set in the same Lambda branch that writes
  `aircraftQuietBasis`, so the extension's panel-wide caveat reads a field
  instead of matching the phrase "outside every city Sky Score covers". The
  phrase survives only as the fallback for bodies cached before the field
  deployed (six-hour service-worker cache); the field is tested for
  `typeof === 'string'`, never truthiness. `AircraftQuietCoverageTests` holds
  field and prose together; the extension e2e asserts the classification and
  prints which leg answered. **Deployed 2026-09-18 14:41 UTC** (ScoreFunction
  alone) and verified from the origin: Watford `outside`, Manchester M1
  `city`, SW11 `measured`; demo-key scope 6 PASS; score sanity 28; the e2e's
  coverage check answers "by aircraftQuietCoverage".
- **`scripts/make.py` runs any Makefile target without GNU Make**, which is
  on no PATH here. It reads the Makefile (one holder), refuses `$(shell)`,
  `ifeq`, `include` and friends rather than guessing, takes `NAME=value`
  overrides, and `--dry-run` prints the expanded commands. Its expansion of
  `web-deploy`, `area-deploy` and `meta-deploy` was diffed against the 15
  commands `deploy_hpi_roll.sh` had retyped: identical, so the runbook now
  names targets instead of carrying a copy. `npm run make -- <target>` is
  the npm alias. `tests/test_make_runner.py` pins the two bugs the 13 Sep
  throwaway expander had and parses the real Makefile on every preflight.
- **`scripts/rotate_epc_token.sh`** deploys the token in `.env` and verifies
  `/epc` from the origin on `available: true` AND `count > 0`, because a
  rejected token is a deliberate 200 with `available: false`. It refuses a
  token equal to the one the live stack has (`sam deploy` writes it to the
  gitignored `backend/samconfig.toml`) and a dirty `backend/`. Guard proven
  red against the unchanged token.
- **`data/uk-locator.json` is regenerated, not traced.** The checked-in file
  was a jagged raster trace on a 130x168 frame from an unknown source.
  `sh scripts/build_uk_locator.sh` now derives it from the ONS LAD boundaries
  (country = ONS code prefix E/W, a new `--keep-prefix`) with every marker at
  the bbox centre of the city's own `<city>-boroughs.json` (new
  `--city-bbox`); 130x148, 72 KB (was 82), real coastline, markers where the
  cities are. Both locator gates green.
- **Permissions-Policy + X-Frame-Options DENY are scripted**
  (`scripts/cloudfront_security_headers.py`, `--plan`/`--apply`/`--verify`),
  waiting on one IAM paste (`CloudFrontResponseHeadersPolicy` in
  `backend/iam-policy.json`; `check_aws_permissions.py` probes the list verb).
  `--verify` was proven red against the live origin and found the `/badge`
  behaviour carrying NO response-headers policy, so the badge SVG answers on
  skyscore.co.uk with no HSTS; the script repoints it too. CSP `report-uri`
  is closed as won't-fix (OPERATIONS s3.3).

## 2026-09-16 - methodology v5.2: growth is anchored on the currency pool

### What changed and why

The growth component's dual anchor scaled each city against ITS OWN fastest
real-terms riser and steepest faller. By construction that put one borough
per rising city at 10.0 and one per falling city at 0.0 every month - 22 of
94 boroughs on a rail whatever their trend - and made a small cohort's leader
changing hands a full-scale flip. The July HPI roll showed it the morning it
landed: Hartlepool +0.8% -> +5.5% nominal took its growth 0.0 -> 10.0;
Newport 8.5 -> 0.0; 78 of 99 investor scores moved on one ordinary release.

**Measured before deciding**, over 24 months of HPI for all 94 sterling
boroughs (`python scripts/cost_growth_anchor.py`, method in METHODOLOGY s4.3):

| design | mean month-on-month change | moves of 5+ | within-city spread |
|---|---|---|---|
| city cohort (v5.1) | 1.44 | 8.2% | 8.79 / 10 |
| **national pool (v5.2)** | **0.76** | **0.2%** | 3.64 |
| 3-month smoothed input, city cohort | 0.95 | 4.1% | 8.60 |
| both | 0.51 | 0.0% | 3.60 |

Smoothing alone barely helps because the per-city rails stay, and it would
publish a trend that no longer equals HMLR's own `Annual_Change`. The pool is
the same move v5.0 made for affordability, for the same reason.

- `max_trend` / `min_trend` are now over every borough sharing the currency
  (`national_trend_bounds` in the Lambda, `nationalTrendBounds` on the site).
  The 5.0 = flat anchor is unchanged. New York's USD pool is its own five.
- New `context.growthRankInCity` `{rank, of}`, the within-city standing, as
  `priceRankInCity` was for affordability.
- `benchmarks`, `/v1/changes` `marketContext` and the `why` workings name the
  POOL's yardsticks; one outside the borough's city is labelled with it:
  `5.0 + +2.1% / +6.3% (Trafford (Greater Manchester), fastest) x 5 = 6.7`.
- The site pools the two API-only cities' trends through
  `BACKEND_ONLY_TRENDS`, written by `build_hpi_prices.py --write` beside the
  prices block (and that refresh now reads the Lambda from source text, so it
  is no longer one city behind the write that precedes it).

### Effect, measured against v5.1 on the July data

- **`balanced`: no score moves** (growth carries 0.00 weight).
- **`investor`: 56 of 99 move**, mean +0.11, max 1.8 (Newport 4.2 -> 6.0,
  Bradford 5.0 -> 6.7, North Somerset 7.1 -> 5.6).
- Growth components at 10.0: 12 -> 2. At 0.0: 11 -> 1.
- **Cross-city inversions (higher real trend, lower growth): 651 of 4,371
  pairs -> 0.**
- Worked example unchanged at growth 3.2 (Westminster is the steepest faller
  in both London and the pool). Published worst-case reproduction residual
  0.0674 -> 0.0721; both documents say "under 0.08".

### Guards

`check_worked_example.py` derives the bounds through the engine's helper
(it built a London-only list, which would have kept agreeing with a stale
s6); `check_openapi_matches_engine.py` caught the new context key before the
spec had it; `borough-score-parity.mjs` agrees on 182 pairs; a new test
gives a Teesside borough a London borough's trend and asserts equal growth,
and bounds the rails. Two tests that borrowed London's fastest riser as the
benchmark now construct their cohorts.

### Notice

The signups register was re-read today: four rows, none a third party's key.
This entry is the record, as for v5.0 and v5.1.

## 2026-09-16 - July 2026 HPI roll: the first roll inside a quarter

### What changed

`avgPrice` and `trend` for all 94 sterling boroughs moved to HM Land
Registry UK HPI **2026-07**, published this morning, in BOTH holders (the
score Lambda and `index.html`, including the backend-only Cardiff and
Nottingham prices block): **177 of 188 fields, 83 of 99 prices.** The v5.1
deflator moved with it - ONS CPIH for July is **3.1%** (June was 2.8%) - in
the Lambda's `CPIH_12M_PCT` and the site's `SNAPSHOT_CPIH_PCT`. All 99 area
pages rebuilt.

**The quarter key did NOT move, and that is a decision, not an omission.**
`SNAPSHOT_VINTAGE` stays `2026-Q3` and the previous snapshot stays May
(`2026-Q2`), so `?compare=previous` and `/v1/changes` now describe
May-to-July movement under the same quarterly framing. Only
`SNAPSHOT_VINTAGE_LABEL` moved, to "July 2026". HMLR publishes monthly and
the comparison is quarterly; treating each month as a snapshot roll would
have made "this quarter" mean "this month". The key next moves at the first
Q4 release (October HPI, ~mid-December), when the July values are copied
into the previous-vintage tables (ROADMAP "Open decisions", item 6).

### Effect, measured against the 15 Sep engine

- **`balanced`: 9 of 99 scores move, all by 0.1** (5 up, 4 down). 48
  affordability components moved, the largest Redbridge by 0.3; the national
  p5-p95 band moved 158,231-717,369 -> 158,435-720,241.
- **`investor`: 78 of 99 scores move, mean -0.24, largest 3.4.** Growth reads
  the month's 12-month trend against the city cohort's extremes, and the
  July release re-ordered several 4-5 borough cohorts: Hartlepool
  +0.8% -> +5.5% nominal took Teesside's top spot (growth 0.0 -> 10.0,
  investor 5.1 -> 8.5); Newport +5.0% -> +2.0% lost Cardiff's (8.5 -> 0.0);
  Bradford 7.4 -> 0.0; Gedling 10.0 -> 2.7. In real terms **29 of the 65
  nominally rising boroughs are falling** (25 of 77 at June).
- Worked example (METHODOLOGY s6, SW11 1AA): total **holds at 5.0**;
  affordability 0.4 -> 0.3, growth 3.6 -> 3.2, every other component
  unchanged. Re-derived and gated (`check_worked_example.py`, 20 of 20).
- London `/v1/changes`: mean trend -3.35% -> -3.42%, falling boroughs 20 -> 21,
  14 scores rose and 1 fell.

### Two things shipped with it

- **The twelve `Prices: HM Land Registry UK House Price Index, <month>
  vintage` source lines are one derived line.** They were hand-written per
  sterling city - the exact shape v5.1 removed for the growth line and audit
  F1 for environment - and this roll reached them first: `--check` reported
  "13 strings say 'June 2026 vintage'" and every one needed retyping.
  `_hpi_source_line()` reads `SNAPSHOT_VINTAGE_LABEL` at request time, and
  `build_hpi_prices.py --check` now asserts what `build_sources()` EMITS for
  every city (each sterling city once, New York never) rather than counting
  literals in the file. Proven red three ways before the numbers were written.
- **`marketContext.summary` on `/v1/changes` no longer infers what SCORES
  did from what the TREND did.** Its tail read "Most scores fell because the
  market fell" whenever the mean trend fell. `balanced` weights growth at
  0.00, so a balanced score cannot move on the trend - between vintages it
  moves on affordability alone - and July is the first pair where the two
  point opposite ways: trend down, 14 of 33 scores UP, and the endpoint
  published "most scores fell" three lines above a `summary` counting 14
  risers. The sentence is now counted from that tally and names the
  mechanism. The 25 Aug fix made it direction-aware; it was aware of the
  wrong direction.

Also: one test (`PreviousVintageDeflationTests`) assumed no borough could
land on the same real-terms trend in two vintages; Tower Hamlets did (-17.0
under both May/3.0 and July/3.1). Its guard now compares against the current
record and bounds the number of coincidences instead.

No weight, threshold or formula changed. `methodologyVersion` stays 5.1.

## 2026-09-15 - methodology v5.1: growth is scored on the real-terms price trend

### What changed and why

`growth` read the nominal HM Land Registry HPI 12-month change, so a borough
whose prices rose 2.2% while CPIH ran at 2.8% scored above the 5.0 "flat"
anchor and the panel said "rising" - its homes had lost value. Costed on 13
Sep before deciding (`scripts/cost_real_growth.py`); done on 15 Sep on the
strength of the numbers: at CPIH 2.8% for June 2026, **25 of the 77 boroughs
the product called rising were falling in real terms.**

- `trendReal = ((1 + trend/100) / (1 + CPIH/100) - 1) x 100`, rounded once
  to 1dp with the engine's own tie rule (`real_trend_pct`, halves away from
  zero like the site's `Math.round` - not Python's `round`, which would send
  a .x5 the other way from the JS mirror), attached to every sterling record
  at import and used as the growth input. The cohort extremes are over the
  same quantity.
- `context.priceTrendPct` is UNCHANGED (nominal - a published field
  integrators read). New: `context.priceTrendRealPct`, `context.inflationPct`,
  `context.growthBasis` (`real` / `nominal`); the comparison block gains
  `previousTrendRealPct` and a step that names the deflation, and its step-3
  workings divide the real trend by the real yardstick. Step 1 ("what prices
  did") stays in cash terms deliberately, and the model sentences say "in real
  terms" so "still rising" and "falling prices score below 5" cannot sit in
  one driver unexplained.
- One deflator per vintage (`CPIH_12M_PCT`: June 2026 2.8%, May 2026 3.0%),
  because `?compare=previous` recomputes the previous score under the current
  formula and deflating May's trend by June's inflation would manufacture
  movement. `previous_dataset()` re-derives `trendReal` after its overlay.
- **New York stays nominal** and says so: no US inflation series is held, and
  dividing dollars by a UK index would be a number nobody measured.
- The growth provenance line is now DERIVED per city
  (`_growth_breakdown_line`), replacing thirteen hand-written strings of which
  twelve carried a literal "June 2026" that the July roll would have left
  stale - the same replacement the afford line had at v5.0. A CPIH source
  line is appended for sterling cities only.

### Effect, measured across the 99 boroughs

Growth moves a mean -1.21, worst -7.0 (Cardiff, +2.2% nominal to -0.6% real
against a cohort whose real fastest riser is barely positive). **78 of 99
`investor` scores move**, mean -0.53; largest Cardiff 6.8 -> 4.1, Rotherham
7.4 -> 5.0, Hartlepool 7.0 -> 5.1. **No other persona moves** - growth is
weighted for `investor` alone - and the worked example goes 4.0 -> 3.6 on
growth with every other component unchanged.

### Guards

- `scripts/check_worked_example.py` re-derives growth - **it never had**;
  only its two cohort bounds were checked, so a wrong growth figure beside
  the right bounds passed - and checks `trendReal` and the CPIH figure s6
  quotes. 20 comparisons, up from 17.
- `build_hpi_prices.py --check` requires a `CPIH_12M_PCT` entry for
  `SNAPSHOT_VINTAGE` and compares it with ONS L55O for the label's month
  (advisory on the fetch, INCONCLUSIVE never PASS when unreachable). Proven
  red on 2.9 against a published 2.8.
- `tests/borough-score-parity.mjs` compares the `investor` persona as well as
  `balanced` - balanced carries growth at 0.00, so a site/Lambda
  disagreement on growth was invisible to the one-way-door gate by
  construction. 182 pairs; proven red on a stale site deflator (52 investor
  rows, 0 balanced).
- `backend/tests/test_real_growth.py`: 17 tests - the ratio, the tie rule
  against `round_1dp` on a sweep, attachment in place, New York's fallback,
  the previous vintage's own month, the response shape, the derived
  provenance, the comparison step.
- Four existing tests pinned v5.0 numbers; three now derive their
  expectation from the response, and the constructed cohort in the
  amplification test sets `trendReal` too (it copied real records, which
  carry it, so overriding `trend` alone changed nothing the engine reads -
  the growth driver simply never fired).

### Echoes

METHODOLOGY s4.3, s6 (growth working, `trendReal` input, the persona table -
which had been stale since v5.0, every row ~1.7 high on the old within-city
affordability), s7, s12, s19, s20; LICENSING.md (ONS CPIH row); the OpenAPI
spec (`priceTrendRealPct`, `inflationPct`, `growthBasis`, the growth
component's description - which still said "linear price trend scaled to
cohort max", v3.2 wording); README and the site footer to v5.1; `api/`
sample; the 99 area pages rebuilt with a basis-aware growth note read from
`context.growthBasis`; the site's `growthScore` fed by `scoredTrend()` with
`SNAPSHOT_CPIH_PCT` beside it, and the panel printing "+2.5%, -0.3% after
inflation" where the two differ.

### Deployed

DEPLOYED 2026-09-15 and verified from the origin: SAM modified ScoreFunction, SignupFunction (+ role) and the API (pending table ACTIVE, confirm route answering HTML, flag off); web + demo + area + meta targets run from the Makefile's own recipes, four invalidations completed; drift 133 of 133; score sanity PASS on 28 postcodes at matching versions; area pages 99 of 99; site == /v1/score on every component of 6 postcodes; demo-key scope 3 PASS; live index.html serves v5.1 with SNAPSHOT_CPIH_PCT 2.8; Cardiff investor 4.1 live, as measured.

### Notice

Measured on the day: the signups register holds four rows - two consumer
subscriptions and two keys, both the author's own - so no third party holds
a key and the 14-day notice METHODOLOGY s7 promises is satisfied by this
entry as the record, as for v4.0 and v5.0. It becomes binding the moment a
first customer holds a key.

## 2026-09-10 - the NSPL roll completed, and the road tier reaches every city

### The derived shares, re-run

The 9 Sep entry below ends with the load in flight. It finished at 22:33 that
night; what the load could NOT do is update the four shares
(`transportWithin800mPct`, `airQualityWhoRatio`, `roadNoiseAboveWhoPct`,
`floodMediumOrHighPct`) that `build_borough_bands.py` derives from a scan of the
same CSV, so both score holders went on describing February's geography against
an August table until this morning. The advisory `borough bands == sources`
stage was the only thing saying so.

**Measured from the git diff after `--write --write-lambda`** (the check
truncates at 40 of its 241 disagreements): **240 numeric field moves, none of
the four scored shares by more than 0.5**, six `Environment` components move
0.1, **one headline score moves - Merton 6.0 -> 5.9** - and one band flips.
That is the whole of a 20 m median position refinement, which is what a
currency roll should look like. Deployed backend-first and verified from the
origin: freshness 99 of 99, drift 133 of 133.

**The band is Dudley road noise, `moderate -> low`, and it prints `50.0%`
before AND after.** The unrounded share crossed the `>= 50` cut under a rounded
figure that did not move. Measured across every published band: 4 of 258
band/figure pairs sit on a boundary that way, three of them pre-dating the
roll. **Bands are cut on the unrounded share by design** - banding from the
printed figure would be the round-twice METHODOLOGY s6 rejects for the score -
and s7.1 now says so. `worked example reproduces` went red on Wandsworth's
shares (58.7 -> 58.8, 2.14 -> 2.11) and s6 was re-derived from the engine, not
patched; `env` and the score did not move. The check's per-field table now
carries `moved` and `largest move` columns, so the next roll is sized before
anything is written.

### The per-postcode road tier was London-only, and a DEFRA zero is a reading

Found by asking `/v1/environment` at one of the roll's 1,520 new postcodes:
**SW11 serves 69.1 dB, M2 4NG serves `None`** with "not measured, or still
being loaded". The road pass had only ever been run against the London mosaic,
though all eleven city mosaics had been on disk since August, and nothing
recorded the gap as open.

**Measured before loading** (`scripts/probe_road_raster_coverage.py`): 100% of
live postcodes in every English city are inside their mosaic and surveyed -
549,336 readings. **And 2.0% of them are zeros** (11,281; 0.7% London to 5.4%
Leicester): ground DEFRA surveyed and found under its lowest mapped band, which
is **40.00 dB in every mosaic, measured**. The loader dropped those with the
sentinels (`raw < LDEN_MIN`), so a surveyed-QUIET postcode got no row and was
told its road noise had not been measured. Audit I3 - the borough share, fixed
1 Sep - one tier down. Small, and every one of them quiet, which is the bad
kind of small.

Road mode now writes the zero as a **bound**, `roadLdenBelowDb = 40.0`, under
its own attribute, after asserting the open raster bottoms out at 40.00 (a
re-fetched mosaic with a 45 dB floor is refused, not published as "under 40").
The Lambda publishes it as **`roadNoiseBelowDb`** - never as a decibel figure,
because nobody measured 40 dB there, they measured "less than" - with a notice
that says *quiet, not missing*; the extension renders `< 40 dB Lden` with the
dot at the bound. `scripts/load_road_rasters.sh` loads all eleven cities,
`--live-only`: `/v1/score` never reads `roadLdenDb` and `/v1/environment`
reaches a postcode only through a reverse geocode, which returns live ones, so
the 61% of the scan that is terminated postcodes would be writes nothing can
read. The aircraft runbook must not copy that flag. The loader gained its first
tests; the 45 dB refusal is proven red.

### Every bulk load in this repo's history ran ~50x slower than it should have

Found because Nottingham's road tier took 17 minutes at ~35 rows/s while the
docstring promised throughput "comparable to BatchWriteItem" from a 25-thread
executor. **boto3's default connection pool is 10.** Fifteen of the twenty-five
threads found it full on every batch, urllib3 discarded their connections and
each call paid a fresh TLS handshake. Measured against the live table with the
loaders' own client: **sequential 17 ms/call (~60/s); 25 threads on a pool of
10, 13/s; 25 threads on a pool of 25, 675/s.** The executor was making things
FIVE TIMES SLOWER than no executor at all. That is the untold half of the
air-quality runs that died at 14 h and 18 h - they had to be running long
enough to meet a laptop sleep - and of every "~1 hour" estimate that never came
true. `ddb_write.MAX_WORKERS` is the one holder for the width, `make_client`
sizes the pool to it, both loaders import it rather than writing `25`, and a
test reads the pool off the CONSTRUCTED client. Teesside's remaining slice
loaded in 37 seconds. The docstring number had never been measured.

### The roll's postcode-level residue, closed

Eight scripts read `nspl.csv` and the morning's re-derivation touched one.
The per-postcode DEFRA tiers sample at postcode POSITIONS, so after the roll
**1,520 new live postcodes in covered cities had no air-quality row and 154
sat on an aircraft contour but scored from geometry**. With the pool fixed the
re-runs were minutes: London aircraft export 70 s, the seven per-airport
coverages ~20 s each, air quality ~40 min live-only. The client datasets were
regenerated so the site moves with the table - **London 35,352 -> 35,441
measured postcodes, 186 re-read after position refinement; regions 7,339 ->
7,332, 150 re-read** - every large move traceable to an ONS position
correction (E16 1QF moved 873 m under the City Airport approach, 10.0 -> 5.0;
DE74 2QG 1.9 km by East Midlands). E14 0XX and E1 0FJ now answer
`quietResolution: raster`. The neighbourhood centroids were rebuilt too: 421
of 481 moved, median 3 m, largest 55 m, nothing added, dropped or re-priced.
`load_status.sh` said "not started" about both DEFRA loads that morning, weeks
after they had finished - it looked under `/tmp` for August's logs, and the
air-quality loader has never printed the `Done.` it grepped for. It reads
repo-root logs, both loaders' summary lines and all eleven road checkpoints
now, and says what it looked for when it cannot tell.

**And a gate for the bound the panel renders.** `tests/extension-panel-render.mjs`
loads `panel.js` into a blank page with its boot call stripped and renders the
Environment section from each documented `/v1/environment` shape - bound,
reading, both, neither - asserting `< 40 dB Lden`, the within-guideline
colour, the screen-reader label and the quiet-not-missing note. The e2e could
not reach it: it drives real listings against the live endpoint, neither
fixture sits on a surveyed-quiet postcode, and the fetch lives in the service
worker behind a six-hour cache. Blocking in preflight; 6 of 12 red on the
pre-change panel.

## 2026-09-09 (evening) - the August 2026 NSPL roll, and a silent schema trap

The postcode table had held the **February 2026** NSPL since July - the one
genuinely stale dataset in the product. The August edition is loading.

**Measured before writing anything**, Feb -> Aug: **+5,494 postcodes and 0
removed**; live postcodes 1,807,729 -> **1,810,364**; 72,554 positions refined
at a median of **20.5 m**; and **81 LAD reassignments touching a borough we
score**, 0.004% of live postcodes. Routine currency.

**A first pass reported 597,960 changed positions**, which would have implied a
national re-grid. That compared the lat/long TEXT; comparing coordinates gives
72,554. The difference is trailing-zero formatting, and the wrong number was
the alarming one.

### The schema trap: a year suffix that moves

February publishes `lad25cd`/`ctry25cd`/`rgn25cd`; August publishes
`lad26cd`/`ctry26cd`/`rgn26cd`, and the file went 36 columns to 35. The loader's
docstring called these columns *"stable across NSPL editions"*. The CODES are
unchanged - all 94 `LAD_TO_BOROUGH` entries appear in both editions - so only
the header moved.

**Four scripts read them and only one survived.** `build_city_neighbourhoods.py`
already resolved by prefix and exits if it cannot; the other three were pinned.

**`build_borough_bands.py` would have failed SILENTLY**, and it is the script
that writes both score holders. It read `row.get('lad25cd', '')` - and `.get`
with a default **returns `''` rather than raising**. Every postcode would have
missed its borough, an empty map would have been returned, and the only symptom
was a line reading `0 live postcodes across 0 cities`. Its floor was `if seen
and not retired`, which never fires when `seen` is 0. **A `.get` with a default
is a silent skip wearing a guard's clothes.**

All four resolve by prefix now, copying the idiom that already existed in the
one script that survived rather than inventing a second one.

### And a blocker that had expired

`BatchWriteItem` is granted - the load runs at ~776 rows/s against the recorded
129 rows/s per-item fallback, about an hour rather than 5.8. The record saying
otherwise had been wrong since the 4 Sep policy restore.

## 2026-09-09 - affordability goes national (v5.0), applied weights, WCAG 2.2

Three commits: `5556619`, `31d2dc1`, `f6aeac1`. Deployed and verified from the
origin the same day - drift **133 of 133**, area pages **99 of 99** against the
live API, `site == /v1/score` agreeing on every component of 6 postcodes.

### METHODOLOGY v5.0: affordability is priced against the country

`afford = clamp((ln(p95) - ln(price)) / (ln(p95) - ln(p5)), 0, 1) x 10` over the
whole currency pool - 94 sterling boroughs, p5 GBP 158,231, p95 GBP 717,369 -
replacing min-max within each city.

Barking and Dagenham **10.0 -> 4.4** at GBP 371,030; Stockton-on-Tees
**0.0 -> 9.5** at GBP 170,923. All **1,619 of 4,371** cross-city borough pairs
that were inverted - a cheaper borough scoring lower than a dearer one - are
gone. **737 of 792 composite scores moved**, London -1.55 mean, Teesside +1.28.

**The recommended curve was measured and rejected.** ROADMAP specified linear
p10/p90; it flattened FOUR of thirteen cities to under a point of internal
spread (Teesside to exactly 0.0) and pinned 22 of 99 boroughs. Log p5/p95
flattens one. The within-city signal is published as `context.priceRankInCity`
rather than smuggled into a score that also claims to mean something nationally.

### Three gates were green while blind, and all three are fixed

- **`check_worked_example.py` had never compared affordability.** It read
  `app.calc_afford(...) if hasattr(app, 'calc_afford') else None`, and there is
  no `calc_afford` - the guard was permanently False, the loop skips a None, and
  the stage printed "every input, bound, component, weight and the final
  arithmetic agree" against a section 6 still showing the min-max formula.
  Second `hasattr()`-on-a-nonexistent-name here; the first dropped seven fields
  from all 99 area pages.
- **The OpenAPI gate divided by the weight of the components present**, and that
  division cannot tell the nominal and applied tables apart - it recovers the
  same score either way, so it sat green for the whole period the response
  published the wrong one. It asserts the published total is 1.0 now.
- **The first five unit tests written for applied weights passed against the
  live defect**, because they read `calc_score`, which was always right. The bug
  was one line later in the response. The guarding test goes through
  `resolve_query`.

### `weights` is now the APPLIED table

`sum(components * weights)` reaches `score` on every borough: Brooklyn
**3.9 -> 4.5**, Cardiff **5.4 -> 6.3**, worst error **1.518 -> 0.069**. The whole
response-side fix was deleting one line - `'weights': weights` sat after the
`**score_data` spread and overrode the applied set the engine already returned.
The spec now carries two schemas because they are two objects: `Weights` is what
a caller sends, `AppliedWeights` what a response returns.

**"Holds by construction" turned out to be unreachable**, and the reason predates
the defect: the engine weights full-precision components and rounds once, while
publishing each at 1dp, so **37 of 720 complete sets already failed to
reproduce**. The gate asserts a DERIVED 0.10 bound, never the observed 0.069.

### WCAG 2.2 AA now blocks

`wcag22aa` joined `WCAG_TAGS` a day after joining `AXE_TAGS`, and keeping the
steps apart is the transferable part: running the rules first turned an
open-ended scope question into a measurement, and the measurement changed the
question - the whole backlog was **16 `target-size` nodes on the vendored
Swagger UI page** and nothing else across 134 page-states.

It was a **nested-interactive** defect, so raising only the anchors would have
made it worse: Swagger nests `a.nostyle` inside `button.opblock-summary-control`,
so 15 nodes were the anchors failing on height while the 16th was the button, at
an ample 306x29, obscured by that anchor down to 306x15. Row to 56px and anchor
to 24px together.

### Four phantom to-dos retired

`ROADMAP` said the 09-08 wave was undeployed when the origin served it
byte-for-byte; `HANDOVER`'s top banner said the deploy was BLOCKED five days and
three deploys after the policy was restored; `CLAUDE.md` carried the same
blocker on the area-page half. **A blocker note that does not name what would
retire it expires silently** - the banner now names the probe that retires it.

### Measured after the fact, and recorded rather than fixed

v5.0 also collapsed WITHIN-city discrimination in twelve of thirteen cities -
South Yorkshire from 2.3 points to **0.1**, three of four boroughs sharing a
score. Reweighting was tested and makes it worse in twelve of thirteen. A
measured disclosure was built and reverted the same day for want of a working
gate; see ROADMAP "Open decisions".

## 2026-09-07 - a full audit, closed and deployed in two waves

Three commits: `b69406a`, `9f8b57b`, `05bca67`, preceded by `441111d` which
throttled the last five open API routes. **8 criticals and 11 importants**,
then the whole second tier - everything the audit found that did not need a
decision. Preflight **39 -> 43 blocking stages**, all green. Deploy drift
**133 of 133 surfaces**, verified from the origin rather than from an exit
code.

### The two with the widest blast radius

**The mobile web homepage had exactly ONE visible link, for ten days.**
`.is-tabbed .sheet-footer { display: none }` was correct the day it was
written: `.is-tabbed` was set on the NATIVE app, which has its own bottom nav.
Two days later the class became the web default at <=900px and nothing re-read
the rule, so it hid the `.sheet-footer` that had been added specifically to
restore those links on mobile. /privacy and /terms were unreachable from every
phone, the three `*-footer-click` events could not fire, and a crawler
rendering at a mobile viewport saw no internal links. Measured 1 -> 10.

**A rule keyed on a class whose meaning changes expires silently.** New
category here, alongside "gates that cannot fail" and "docs that contradict
code".

**Retired stations were inflating a SCORED field.** The 2026-09-01 NaPTAN fix
excluded 806 inactive nodes from the station LIST a user reads and not from
the share that SCORES - 0.25 of liveability, in both holders. City of
Nottingham `good` -> `moderate`, live 5.3 -> 4.5, **published score 8.3 ->
8.0**. The half that got the fix had the visible symptom; the half that missed
it had the blast radius.

### Wave 1 - the criticals

- **`/v1/chat` calls Bedrock in `us-east-1`** and four published documents said
  that could not be happening. SUBPROCESSORS gained row 18 and a rewritten s5
  (TWO outbound routes, one leaving the EEA); SECURITY.md and METHODOLOGY s15
  corrected. `backend/tests/test_data_residency.py` compares the CODE's regions
  to the REGISTER, so a new region reds on the day it lands.
- **London's `/v1/score` credited no price source at all.** The 2026-08-25 edit
  removed HM Land Registry reasoning it backs `/epc` and `/sold-prices` "not
  this response" - right about sold prices, wrong about `avgPrice` and `trend`,
  which are HPI. Every other UK city carried the line.
- **Nottingham's crime rate had never been compared.** It sat outside
  `CITY_PFA` under a comment whose reason covered three of its four boroughs.
  Now compared, and it agrees with ONS.
- **Three blocking gates checked less than they claimed**, all now derived:
  `area pages match the live API` passed on ZERO pages, `score sanity` never
  checked `env`, borough parity floored at 60 against a real 91.
- **An unauthenticated 500 on `/badge`** via path injection - `quote()` defaults
  to `safe='/'`, so `../outcodes/SW11` traversed into the postcodes.io PATH.
  That 500 defeats the badge's whole contract: it renders in an `<img>` on a
  customer's page.
- **METHODOLOGY denied that road noise scores**, in four places. It is 0.35 of
  `environment`, and the first of those statements was itself a dated
  correction that had become the false claim.

### Wave 2 - the second tier

- **METHODOLOGY s6 rebuilt and GATED.** The worked example an auditor executes
  had broken its own reproducibility claim three times.
  `scripts/check_worked_example.py` re-derives every input, both cohort bounds,
  the components, the weights and the arithmetic. **Rebuilding it found the
  structural cause:** at SW11 1AA the live `quiet` comes from the DEFRA RASTER,
  not the geometry the example hand-derived, so every growth in raster coverage
  diverged it again.
- **Two more orphaned gates wired in**, the 5th and 6th here. `pwa-check` was
  reachable only through `make`, absent from PATH in Git Bash, so it had never
  run. `changes-why` found a STALE ASSERTION rather than a defect: it required
  the copy to say "market fell", and the mean trend moved -3.35% -> -3.03%, so
  the market did not fall and the page had rightly stopped saying it had.
  **A direction word in an assertion is scheduled staleness, like a count.**
- **LICENSING.md** gained five datasets in live use - including the curated New
  York SCORED inputs, five boroughs of a commercial API with no licensing
  position recorded anywhere - and its TfL row was corrected: NaPTAN has
  supplied the transport sub-score since v3.6 and `score/app.py` makes no TfL
  call at all.
- **PROJECT_DOCUMENTATION.md** described the live, key-gated, billable
  `POST /v1/chat` as removed, and was stale on every headline fact.
- **`build_borough_bands.py`** still had the single substring borough lookup
  `index.html` was corrected away from on 2026-08-12, and it is the half that
  WRITES: proven, the old pass sends North West Leicestershire to Leicester's
  record. Also `--check --write-lambda` no longer rewrites `app.py`.
- The device token moved to `crypto.getRandomValues` (it IS the favourites
  partition key); `security.txt` `Policy:` pointed researchers at a licence
  table; `status.html` reported "Up" for a route a keyless probe never reached;
  `color-scheme` declared on all 8 hand-written pages; extension UI text
  rebranded to Sky Score.

### Four lessons, all paid for

1. **Restoring a hidden surface restores its defects with it.** Un-hiding the
   footer produced three further defects in sequence, each only findable once
   the previous was fixed.
2. **A check must know WHO IS SPEAKING.** Four times a check read
   content-under-test as a verdict - New York's "NOT HM Land Registry" as a
   credit, a correction quoting its own withdrawn sentence, and the app's
   "Line status could not be checked" notice as a gate's confession.
3. **A gate's summary must count what it DID, not what it was handed.** Two new
   gates reported "99 pages" while examining zero, both because the detail
   string quoted `pages.length` instead of `examined`.
4. **A derived artefact is only as trustworthy as the assertion you make about
   it.** A grep-derived deploy script silently dropped the multi-line recipes,
   reproducing the 2 Sep partial-deploy trap; counting expected surfaces caught
   it before it ran.

### Still open, deliberately

The IAM privilege-escalation path (`OPERATIONS.md` s3.8 - needs a console
session AND a real deploy to verify, and an untested IAM edit is what caused
the 3 Sep outage), the `healthcareWithin1kmPct` field name, and the four
numeric decisions from 4 September.
## 2026-09-04 - the policy is restored, and the wave reaches users

**The blocker was one console action, and it is done.** `FlightMapDeployPolicy`
had been REPLACED by its three Observability statements rather than extended by
them; pasting the whole of `backend/iam-policy.json` back restored it.
`scripts/check_aws_permissions.py` reports **18 granted, 0 denied**, against
7 granted and 11 denied that morning.

**The fingerprint is the part worth keeping.** Every verb the probe found
GRANTED lived in statements 13-15 of that file; every verb it found DENIED lived
in statements 1-12. A split landing exactly on the statement seam is what an
overwrite looks like, as against a resource-scope or condition problem.

### Deployed, and verified from the origin

`web-deploy-all` ran 53 of 53 commands, all 8 CloudFront invalidations reported
Completed, and `check_deploy_drift.sh` finds **133 of 133 surfaces matching the
live origin** with all 20 precached assets present. No backend deploy was
needed - the wave touched no `backend/lambdas/` file. Full preflight is
**RESULT: PASS, 39 of 39 blocking stages**, with `aws perms == iam-policy.json`
and `deployed == source` both flipping from *deviates* to *ok*.

### `dynamodb:BatchWriteItem` is GRANTED, retiring a recorded constraint

Probed with an empty request - a validation error, not a write - and it returns
`ValidationException`, so it reached the service. **An NSPL vintage roll is no
longer a ~6 hour job on the per-item path.** That constraint had stood since
2026-07-27, and the comments in `load_nspl.py` and `load_defra_raster.py`
asserting the denial are corrected in this pass.

`logs:DeleteLogGroup` is granted for the first time too, so the orphaned
log-group cleanup in `DRAFT_security_retention_passage.md` section 1 is now CLI
work rather than console work.

### A commit past a red gate, deliberately

The wave was committed while `log retention == privacy.html` was still red,
because the gate could not READ log groups and so reported **UNVERIFIED rather
than a disagreement with the page**. Committing source changes nothing about
what `/privacy` serves, while holding a verified wave back kept it on one
machine only. The exception is recorded in the commit message; the gate passed
on its own terms hours later.

### Records corrected

`CLAUDE.md`'s two `/aws-debug` lines had contradicted each other since
3 September, when a correction touched one of them. Also retired: a HANDOVER
section headed *"PAUSED MID-ROLL - read this FIRST"* describing a working tree
that stopped existing on 26 August, and a sibling headed *"NOT DEPLOYED"* for
v3.9, which went live the same day. **An active instruction that outlives its
subject is the worst shape of a stale record**, because scanning for what to do
next is exactly when it gets obeyed.

Recommendations were recorded against the four open decisions. The one worth
repeating here: **do not fix affordability with a price-to-earnings ratio.**
`METHODOLOGY.md` section 10 commits that income or wealth distributions of
residents are never inputs, and that section exists because the customer set
includes Sharia-compliant home-finance providers.

## 2026-09-03 - the B2B contract is corrected, and the deploy user loses its policy

**Committed as `2b08ba9` and DEPLOYED on 2026-09-04.** This paragraph read "IN
SOURCE ONLY, NOTHING HERE IS DEPLOYED OR EVEN COMMITTED" for one day, which was
true when written. `FlightMapDeployPolicy` had been replaced by its Observability
statements rather than extended by them, so no deploy could run and the blocking
`log retention` gate could not read log groups. See `HANDOVER.md` §0.

### The published OpenAPI spec described an engine that does not exist (F2, F3)

Closing two audit findings open since 29 August. `score-demo/openapi.yaml` is the
artefact integrators generate clients from, and it contained the string `env`
**zero times** - across `Components`, `Weights` and `sourceBreakdown` - while
every UK response outside Cardiff and New York has carried the component since
v3.9 on 26 August. A strict generated client flagged an undocumented field on all
of them; a lenient one silently dropped 0.14-0.18 of the score.

Also corrected there: `enum: [london, nyc]` in **four** places against thirteen
served cities, so a generated client rejected eleven of them; a `quiet`
description still denying that road noise is scored (false at v4.0, where road is
0.35 of `env`); the three `Context` keys the API emits and the spec never declared
(`liveResolution`, `environmentResolution`, `environmentSingleInput`); and a
`methodologyVersion` example of 3.2 against a live 4.0.

`api/index.html` said "four components" and its sample payload - captioned "field
names as the live API emits them" - carried the pre-v3.9 `family` weights. The
browser demo drew four bars summing to **0.86**, so a prospect saw a headline they
could not reproduce; it now draws five, and `compRow` gained the null guard that
had to come first, since `value.toFixed` would otherwise throw on exactly the
cities where `env` is legitimately absent.

**Gated by `scripts/check_openapi_matches_engine.py`, blocking.** It derives the
expectation from `app.PERSONAS`, `app.CITIES` and `app.METHODOLOGY_VERSION`, and
finds enums by RECURSIVE WALK keyed on contents rather than by known path -
because the spec's own comment records that "three enums in this spec listed
personas and only one was complete". That paid on its first run: it caught a
FOURTH city enum, in `BatchRequest`, that the hand fix had missed.

### `Quiet Skies` accuracy is now published, and derivable

The headline component is a geometry ESTIMATE for most postcodes, and its error
had been measured ONCE during the v3.8 work and recorded only in prose. It is now
published on the API landing page and reproduced by
`scripts/check_quiet_estimate_error.py`: over all **35,352** London postcodes
DEFRA measured, **MAE 1.879**, median 1.5, p90 4.2, and a signed bias of **-1.74
meaning the estimate reads LOUDER than DEFRA** - pessimistic, the safe direction
for a noise product. **It is not a global accuracy figure**: it describes
postcodes near airports, the only population where DEFRA published anything to
compare against, and some share of the bias is COVID-suppressed traffic in Round
4 rather than estimator error.

### Affordability and growth are cohort-relative, and the area pages now say so

Both are min-max scaled WITHIN each city, so the cheapest borough of every city
scores 10.0 and the priciest 0.0 whatever the money involved. Measured: **Barking
and Dagenham published `Affordability 10.0` at GBP 371,030 while Stockton-on-Tees
published `0.0` at GBP 170,923** - a borough 2.2x cheaper reading as the least
affordable, with the price in the same table. The ten points cover **GBP 40k of
spread in Merseyside and GBP 879k in London**.

Nothing is miscomputed and the API provenance, `index.html` and METHODOLOGY all
disclosed it. The 99 area pages did not, and they are the surface a stranger
reaches from a search engine. Every affordability and growth row now carries
"Scaled within this city only - 10 is the cheapest of N areas here, not
nationally". **Whether to change the scaling itself is open** - see ROADMAP.

### The area pages gained the fifth component

`build_area_pages.py` added four component rows against the API's five, so the
arithmetic a reader could do never reached the headline: Camden's five weighted
components give 6.57 -> 6.6, while renormalising the four shown gives 6.92. **90
of 99 pages now carry an Environment row, and the 9 that do not are exactly
Cardiff (4) and New York (5)** - matching the recorded coverage without the
builder being told to expect it.

### Two gates were measuring less than they claimed

**The flood georeferencing gate** promised "under seven minutes" and took 15m46s.
The cause was not latency: the EA host answers **HTTP 403 from an Azure
Application Gateway** for most requests at the old pacing, and a bare
`except Exception` had been discarding the cause since the file was written. It is
a rate limit, but a TOKEN BUCKET returned as 403 rather than 429 - slowing to a
2.5s pause made it WORSE (75% blocked against 65%), because a steady 0.4 req/s
still outruns the refill. Measured recovery: three consecutive calls succeed after
30s idle, so the sustainable rate is about one request per 10 seconds. **The
runtime was never the defect** - 88 requests at that rate IS 15 minutes. The
defect was that most of it was spent failing and recovering, so each class scraped
the `MIN_COMPARED` floor of 3 instead of comparing every point it drew. With
`WORKERS` 2->1 and `PAUSE_S` 0.8->10, London went from 3/3 and 5/5 with four
samples lost to **4/4 and 4/4 with none lost, and faster**.

**`tests/a11y-source.mjs`** carried the same fixed `waitForTimeout(1200)` that
`panel-contrast.mjs` was fixed for on 1 September, justified by a comment claiming
the render is synchronous - which, if true, would make the sleep unnecessary. Now
a bounded 15s poll, proven red against an unreachable panel.

### A new gate: the deploy user's permissions

`scripts/check_aws_permissions.py` (advisory) probes what the deploy user can
ACTUALLY do and compares it to `backend/iam-policy.json`. **It found a live outage
on its first run** - the policy replacement above. It is a capability probe rather
than a policy diff because `iam:ListAttachedUserPolicies` is itself denied, and it
classifies on the ERROR CODE, treating `ResourceNotFoundException` as GRANTED:
authorisation precedes resource lookup, and reading that error as a wall is
exactly what produced a false "no log access" claim in this repo for five weeks.
It reports **18 probed of 110 declared**, and says so - the other 92 are
destructive or stateful and are deliberately not exercised.

### Corrected figures that had expired

- **Rank-to-price correlation**: London was recorded at **-0.23** and is **+0.55**
  today, because `environment` scores prime central London badly on NO2 and sank
  Mayfair and Belgravia. The nine generated cities are still 0.65-0.89 and still
  disclose, so **no city crossed the 0.60 threshold** - but the constant was
  chosen because "nothing sat between -0.23 and 0.67", and London now sits in that
  gap, 0.05 from flipping the disclosure on 128 neighbourhoods.
- **Affordability weight**: METHODOLOGY and CLAUDE.md both said "~31% of the
  balanced score". It has been **0.27** since v3.9 multiplied every other weight
  by 0.86 to make room for `env`.


## 2026-09-02 - the 1 Sep wave goes live, and the deploy finds two more defects

**DEPLOYED AND VERIFIED FROM THE ORIGIN.** Backend first (SAM: Score, Epc,
Transport, Chat all `UPDATE_COMPLETE`), then the web half, then every
invalidation waited to `Completed`. `area/nottingham/rushcliffe/` now publishes
**3.4 / `Quiet skies 5.0` / `Moderate`** where it published 5.0 / 10.0 / `Low`,
and `area pages match the live API` went from **FAIL, 48 stale** to **99 of 99**.

### `area-deploy` never invalidated CloudFront - the deploy looked done

It was the **only** deploy target with no `create-invalidation`, and no other
target's paths covered `/area/*`. All 100 pages uploaded, every command reported
success, and the origin went on serving the old figures - so the first
verification still showed Rushcliffe at `Quiet skies 10.0/10`, the exact number
C1 exists to correct.

`--cache-control "public,max-age=3600"` is what made it silent: the stale window
closes by itself within the hour, so the same deploy looks broken if checked
immediately and fine if checked later. That reads as a flaky check rather than a
missing step. **Same shape as the 2026-08-26 incident** - uploads succeed, cache
is not cleared. `area-deploy` was also **absent from CLAUDE.md's deploy table
entirely**; both fixed.

### The drift gate could not see 117 of the surfaces it seemed to cover

`check_deploy_drift.sh` reported **"5 of 16 surfaces differ"** on a morning when
**all 100 area pages and `data/borough-extra.json` also differed** - roughly 106,
not 5. Its `SURFACES` list held 16 PAGES and none of the 17 files
`make data-deploy` uploads. `tests/area-page-freshness.mjs` did not cover the gap
either: it reads the SOURCE off disk, so a rebuilt-but-undeployed set passes it.

Now **133 surfaces**, both new lists DERIVED (data from the Makefile target,
area by walking `area/`) so neither can freeze the way `copy-web.mjs` did (F41).
Per-pass floors of 17 and 100, **all proven red** - wrong origin, data floor at
zero, area floor at zero.

### D8's mobile half, measured before it was fixed

At 390x844 with a borough selected, `#sidebar-title` was **0x0** and the panel
carried **no h1 and no h2 at all** - six h3s and nothing over them. There is **no
tabbed "analysis" view** to reach: the result renders as a card inside
`data-mview='search'`, which is what defeated the previous attempt. Fixed with
flex `order` - the first `order:` declarations in the file - because simply
un-hiding `.sidebar-header` places it in the map chrome band, the collision this
file has shipped three times. `#tab-analysis`'s `padding-top` was deliberately
left alone: it is load-bearing for the absolutely-positioned `.result-close`.
Re-measured: phone shows `<h2> HOUNSLOW`, desktop unchanged, `responsive.mjs`
**71/71 clean**, `panel-contrast` 88 phone nodes and **0 below AA**.

### D11: no page declared `color-scheme` at all

The 99 area pages carry a `prefers-color-scheme` block and repaint for dark
mode, but without `color-scheme` the browser still drew its own furniture in
light. Added to both templates in `build_area_pages.py`. Whether the 9 main
pages should have dark mode is D9 and remains open.

### N1 7SX diagnosed - both obvious causes refuted

A tier mismatch was refuted (`ldenDb: 35` is the pre-2026-08-03 **nodata fill**;
`_RASTER_MIN_PLAUSIBLE_DB = 40.0` rejects it, so the API uses geometry too), and
so were differing coordinates (NSPL and postcodes.io agree to 6 dp). The
components summed to **7.045**, five thousandths under a rounding boundary; the
1 Sep wave moved Hackney's `env` 5.2 -> 5.1 and carried it clear. **The finding
is the sensitivity, not the value**: the two sides compute postcode quiet through
separate geometry implementations, and `SiteApiGeometryParityTests` compares the
waypoints, not the arithmetic.

---

## 2026-09-01 (later) - the four wrong numbers, and 46 contrast defects

**DEPLOYED 2026-09-02** - see the entry above. (This section said "IN SOURCE
ONLY. Not committed, not deployed" until then.)

### Four published-number corrections, each reproducing a hand-computed figure

- **The aircraft near-field floor was a DISC** (audit C1). `footprint_for()`
  returns an equivalent radius and the floor compared the borough ring against
  it, while Round 4 contours are strips along the runway centreline - East
  Midlands' is 21.2 x 3.8 km against a disc of r = 3.46 km. **Rushcliffe missed
  the disc by 180 m** and published `Quiet skies 10.0/10` over **10.43 km2 at
  >=55 dB peaking at 65.6 dB**, while Solihull published `moderate-high` on a
  comparable 9.21 km2. The floor now tests the borough against the >=55 dB cells
  in that airport's own GeoTIFF, via a checked-in measurement whose `--verify`
  re-derives it from the rasters. **Rushcliffe scores balanced 5.0 -> 3.4 and
  quietlife 6.4 -> 4.0**, exactly as predicted. Knowsley moved the optimistic
  way and was checked, not accepted: **0.76 km clear** of the nearest loud cell.
  Teesside and Cardiff keep the disc because Round 4 maps neither airport.
- **Neighbourhood medians included HM Land Registry Category B** (audit C2) -
  repossessions, power-of-sale transfers, mortgage-identified buy-to-lets and
  every property-type-'O' row. HMLR's own statistics and the UK HPI use category
  A alone, and `avgPrice` beside it was already validated against HPI by a
  blocking gate, so **one product published two price bases**. **TS26 Hartlepool
  125k -> 175k (+40.0%)**, WV2 +26.7%, LS2 -18.5%. 485 rows -> 481; the four
  drops fell below the 30-sale floor once the repossessions stopped propping
  them up.
- **Borough bands were weighted by TERMINATED postcodes** (audit F38):
  **915,867 excluded, 578,940 live remain - 38.7%.** The `(99.999, 0.0)` guard
  catches only the unlocatable ones, which is why it looked handled.
- **DEFRA road `0.0` was dropped from the share's own denominator** (audit I3).
  0 means "surveyed, below the lowest mapped band" - a quiet reading - so
  `roadNoiseAboveWhoPct` was computed among the noisier postcodes only. Its
  flood sibling twenty lines away had explained the identical trap all along.

**811 fields updated across both holders, plus 3 aircraft bands.** Wandsworth
6.3 -> 6.2: transport 83.0% -> 74.8% (`excellent` -> `good`), flood 7.04 ->
2.14, road 55.3 -> 58.7. The direction is not noise - terminated postcodes
cluster in redeveloped inner-urban land, nearer both the stations and the river.

### 46 contrast failures, where the audit found 2

`tests/panel-contrast.mjs` measures effective contrast itself over the borough
panel and the area panel at two viewports. **Axe reports `colour-contrast` as
INCOMPLETE for 66 nodes in this state and as violations for 0**, and a gate
reading `violations` counts every one of those as a pass - which is how
`.score-explain` shipped at 4.47:1 under five rows of every panel and the
persona switch at 2.71:1. The worst was the `↗` link arrow at **2.11:1**, seven
per panel. The fix needed no new colours: `--orange-text` / `--green-text` /
`--yellow-text` were added on 2026-08-12 under a comment saying the next use
would inherit the fix. The call sites never adopted them.

**Two of the audit's own findings were INVERTED** and are corrected in
`AUDIT_REPORT.md` §4a: the borough panel HAS been scanned since 24 August - the
scan opens the AREA panel and calls it the borough one - and the panel DOES name
the borough on desktop. What never changed is `document.title`, now fixed.

**The new gate reproduced that same defect inside itself on its first run** -
its borough route fell back to a ranking row, so both states measured one panel
while the report named two. Identical node counts (204/204) was the tell.

### Also fixed

- **I2** 34 provenance strings said `May 2026 vintage` against June figures
  served since the 25 August roll; `build_hpi_prices.py --check` now asserts the
  prose names the vintage it verified the numbers against.
- **I18** `score_bulk.py` had crashed on every run since 22 August, and its OGL
  attribution file credited postcodes.io for lookups ONS served.
- **I28** City of London's crime rate is a Sky Score estimate and
  `liveResolution` said `measured`. The wording took two passes: demoting the
  input made the existing string claim the weight was redistributed, which is
  false - the estimate still scores.
- **I29** `env` is accepted as an optional fifth weight, and a rejected override
  returns 400 with a reason instead of silently scoring under `balanced`.
- **I31** EPC returned "no certificates on record" for an envelope it could not
  read - one upstream rename from saying it about every postcode in the country.
- **I33** favourites rendered "No saved locations yet" on an API failure, and
  filed every non-NYC favourite under a heading reading "London".
- **I34** "four components" over five rendered rows, and a ranking header whose
  percentages summed to 82-86%.

### D10 - the navigation's tap targets, and a fix that had been overridden

**A regression, not an unfixed item.** `.country-btn` has carried
`min-height: 24px; min-width: 24px` since 2026-08-23, added with a comment
citing WCAG 2.5.8 by name - and `.app[data-mview='search']` overrode it back to
`min-height: 14px`. That override shipped as the NATIVE-only redesign, and the
tabbed layout became the **web default on 2026-08-28**, so a rule written for
one App Store build silently took over the accessibility of every phone visitor
five days after the fix landed. **A narrower override of a criterion the base
rule exists to satisfy is worth being suspicious of on sight.**

Measured before: **24x14 and 28.3x14 at 390x844, 320x568 and landscape
844x390**, while desktop - which never sees the override - was a correct 24x24.
The ten city chips below them were **47.8x22 to 95.5x22**, and being a
segmented control with `gap: 0` they cannot claim the criterion's spacing
exception either.

**Restoring the target made the two tiers overlap by 4px**, and
`selector-widths.mjs` caught it - the gate exists precisely because the two rows
are independently absolute-positioned, so every override that moves one must
move the other. The chip strip's `top: 24px` turned out to be a number derived
from the 14px defect rather than from the design; it is `32px` now (4 + 24 + 4).
Type size is unchanged, only the targets grew, and the map band is MEASURED from
`navBottom` so it absorbs the extra height - verified by `map-fit`, `responsive`,
`city-switch`, `native-sim-render` and the WCAG scan.

### Three more audit findings closed - F26, I17, I26/F8

- **F26 - London's aircraft raster was declared painted from an href**, and the
  gate read the same attribute, so it could never disagree. Measured against the
  committed tree with the PNG **failing entirely**: London rendered the
  five-band decibel scale under the title "DEFRA AIRCRAFT NOISE (dB Lden)" with
  no "(NO DATA)" - a confident scale over a map with no surface - and did the
  same when the PNG succeeded, because the flag never depended on the load
  either way. `#defra-aircraft-img` now has `onload`/`onerror`: the flag comes
  from the outcome, a failed load takes the href off the map as well as the
  scale, and the gate counts `data-loaded`, exactly as NYC's tiles already did.
  Honest in both directions, verified by aborting the request.
- **I17 - `/favourites` had no per-method throttle**, so all three routes
  inherited the 50 RPS stage ceiling while POST writes permanently into a
  PITR-backed, TTL-less, `Retain` table. Now 2 RPS on the writes, 5 on the read.
  **The guard is the real outcome**: this is the third instance of the shape
  after /epc and /badge, so `test_route_throttles.py` now asserts that every
  unauthenticated route is throttled or explicitly listed - and running it found
  **five more** on the ceiling (/nhs, /sold-prices, /transport, /v1/regions,
  /v1/changes). Those are listed with reasons rather than throttled blind: three
  are called by the consumer site on every postcode lookup, and picking a limit
  too low 429s real visitors. A TTL is NOT added - that deletes user data on a
  schedule and is the owner's call.
- **I26/F8 - `?compare=previous` explained every score under `balanced`** while
  `scoreChange` came from the caller's persona. Growth is 0.00 for every persona
  but investor, so an investor's biggest driver was dropped from its own
  explanation as a zero-weight factor, and the parts could not add up to the
  whole. `weights` is threaded through and is required and positional.
  **Two tests could not fail before this one could.**
  `test_compare_previous_includes_attribution` asserted the identity all along
  and exercises the DEFAULT persona, which is balanced - the hardcoded value.
  And the replacement's first draft used Ealing, whose investor change is -0.1
  with an empty pre-fix attribution: the sum test compared 0 against -0.1 inside
  its own tolerance, and the weights test looped over an empty list. It uses
  Lewisham now, which moves -1.0 across two factors, and carries a floor that
  refuses a vacuous pass. Red-proven against the committed code.

### The first full preflight of this wave was RED, and found three real defects

The wave had never faced a complete gate run. All three below are consequences
of it, and none was in the handover's list of expected reds.

- **NYC's late tile callback relabelled ANOTHER city's legend.** `layer-honesty`
  failed on whichever city came after New York - random across runs until
  instrumenting made it deterministic (West Midlands, twice of two,
  `scaleShown=true hasRaster=false`). Only the NYC branch fetches tiles, and it
  guards its callback with `generation !== aircraftTileGeneration` so a later
  NYC render owns the legend - but the counter was incremented **only inside
  that branch**, so switching to a city that paints no raster never bumped it.
  geo.dot.gov was measured at 11.6 s, so the callback routinely lands after the
  switch: the new city hides the scale correctly, and NYC's callback turns it
  back on and leaves it on. **A five-band decibel scale over a map with no dB
  surface** - the exact defect that file's own comment describes NYC having had,
  by the one route its guard could not see. Every entry into the branch chain
  now owns the legend.
- **And the gate that caught it was itself measuring an instant, not a state.**
  With the app fixed, the next full run failed on NYC in the OPPOSITE
  direction - "scale hidden but a dB surface IS painted", the exact message this
  file's own comment records from an earlier failed fix attempt. `networkidle`
  is not the end of this layer: `renderTileGrid`'s `onSettle` fires only once
  every appended tile has loaded or failed, or after its own **20 second**
  hung-tile deadline, and networkidle can fire in a gap BEFORE the tile requests
  are issued. Measured: one run reached networkidle at **4,891 ms** with all
  tiles loaded and agreeing for 35 s straight. The gate now polls to
  settlement - **which is not "assert until true"**, because the property is
  "once settled, the legend matches the map" and both defects it exists for are
  PERSISTENT: neither the flag-set-before-load nor the stale-callback case
  self-heals. Proven by reinstating the generation defect: it reds, having
  waited the full 25 s, and the new `~ took 25000ms to settle` line is that
  signature.
- **`data/aircraft-footprint-boroughs.json` invented a phantom city.**
  `<city>-boroughs.json` is a convention, not a filename: **five scripts**
  enumerate cities by globbing it (`check_flood_georef`, `fetch_ea_flood_risk`,
  `fetch_defra_road_noise`, `fit_city_projection`, `build_city_stations`). The
  blocking flood gate found a city called "aircraft-footprint", had no mosaic
  for it, and refused to pass under its own rule that an untested class is not
  an agreeing one - the gate working exactly as designed. Renamed to
  `data/aircraft-footprint.json`, because the file is a measurement per borough
  and not a city's geometry; an exclusion list in five places would have to be
  remembered by whoever adds the next data file. `.gitignore` now says why.
- **Four curated area labels became dead config.** The category-A filter took
  L2, L28, SR1 and B7 below the 30-sale floor, so their labels described
  districts we no longer publish and `--check-names` reported four
  uncorroborated names. `check_names(publishable)` already skips those during a
  build, but preflight runs it STANDALONE, where every label must corroborate -
  deliberately, because that is the stricter reading when no build says what
  will ship. So the dead labels go rather than the check being loosened. **281
  curated names, all corroborated.**

### I19 - one tram stop published as five stations

**Measured first, on the published arrays: 943 stations, 170 of them a place
already listed, 166 in South Yorkshire.** Sheffield Supertram names each
direction as its own NaPTAN node and nothing stripped them, so **Attercliffe
shipped as five "stations"** and a quarter of "nearest four stations" panels
filled four rows with fewer than four places. South Yorkshire **268 -> 102**,
the whole product **1,651 -> 1,415**.

Separately, **NaPTAN keeps retired nodes with real names and coordinates** and
`Status` was never read: **806 excluded**, among them Oldham Werneth (closed
2009), North Woolwich and Silvertown (2006), Angel Road (2019) and Garston
(Merseyside). The reader now **hard-fails on an absent `Status` column, and
again if a scan that kept stations excluded no inactive ones** - the same
two-directional guard the terminated-postcode reader carries.

**The strip was proven safe before shipping**, because `clean_name`'s docstring
records a strip that edited a name: of 180 names changed, **175 merge into a
place listed within 800 m**, and the 5 with no sibling keep a real place name.

**`tests/test_station_lists.py` is new, offline, and in the root pytest suite** -
it reads the SHIPPED arrays rather than re-running the builder, because the
builder needs the 101 MB gitignored NaPTAN CSV and a test that only runs where
the raw data is present is a test that does not run. **It found a third instance
on its first run**: Manchester published "Besses o'th'Barn" and
"Besses o'th'barn" - one stop, two entries, one capital letter apart. The dedup
key is `casefold()`ed now and the display spelling is chosen rather than taken
from whichever row arrived first.

**And one removal is worth knowing about.** Grange Hill is an open Central line
station that London no longer lists: its ACTIVE nodes are 50 m outside the
boundary polygon while the RETIRED one was inside, so it had only ever been
published by accident. The limitation it exposes - containment never lists a
station just outside a city - is pre-existing and now written down.

### The three new gates are wired in, and the contrast one had to be split

All three were written on 2026-09-01 and **none was in `scripts/preflight.sh`**.
This repo has had four orphaned gates already, so wiring them was the same day's
work, not a follow-up. Each was run before being wired, which is how the last
two items below were found.

- **`panel contrast, borough (AA)`** blocking, **`panel contrast, area (AA)`**
  as a `net_check`. **`aircraft footprint == DEFRA`** and
  **`neighbourhood medians == PPD`** advisory, on their gitignored inputs alone -
  the GeoTIFFs and the 155 MB Price Paid cache. Both were run with their data
  present and both are green: the footprint file reproduces across **48 boroughs
  in 8 cities**, and **481 published medians across 9 cities reproduce from
  category-A Price Paid, 0 differing** - which is the C2 fix verified end to end
  rather than asserted.
- **The contrast gate reds intermittently, and "flaky" was not the diagnosis.**
  It allowed a fixed 1200 ms settle before asking whether the panel had
  rendered. Measured warm, the area panel renders **113-147 ms** after the
  click; on a cold run the same sequence overran the budget and the gate printed
  `could not open` against a tree whose panel was fine. It polls for the state
  now, bounded at 15 s. A state that never opens still reds - proven, by
  breaking the selector.
- **Which uncovered the real finding: the two states have different network
  needs.** Re-run with every offsite request aborted, the borough panel measures
  134 nodes at desktop and 87 at phone, while **both area states fail with the
  exact signature of the intermittent red** - the area panel is reached by a
  ranking-row click that runs `triggerSearch()`, which resolves the district
  through `api.postcodes.io`. So a stage documented as needing no network needed
  one for half of what it measured. The honest fix was not an in-gate skip -
  that is "nothing wrong here" meaning "I could not look" - but `--only=<state>`
  and two preflight stages, reusing the `check` / `net_check` split that already
  prints a skipped stage on its own line and marks the run INCOMPLETE. The
  borough half - the state nothing had ever scanned - stays blocking and
  offline-capable.
- Same pass, **CLAUDE.md's advisory list named four of the six advisory stages**
  that existed, having never been updated when `p8` and `borough bands` were
  added. Corrected to all eight, with the instruction to count the call sites
  rather than trust the sentence - the same treatment the `net_check` list got
  on 2026-08-30 for the identical reason.

## 2026-08-29 (later) - the audit, and the panel nothing had ever rendered

**Full audit: 45 findings, 9 critical.** Report in `AUDIT_REPORT.md`, previous
archived as `AUDIT_REPORT_2026-08-21.md`, raw findings preserved in
`audit-findings-2026-08-29.json` so verification can resume without repeating
the survey. **Only F25 is fixed; everything else is recorded, not addressed.**

**The worst finding is the EA flood mosaic**, wrong in 10 of 11 cities.
`fetch_ea_flood_risk.py` clips edge tiles to the city bbox but always requests
2000x2000 px whatever their extent, then mosaics at a uniform 10 m/px - so a
9 km edge tile is rendered at 4.5 m/px and pasted as if 10, stretching real
flood polygons about twofold. Checked by hand: **only Nottingham's bbox is an
exact multiple of the 20 km tile**, so the other ten all carry partial tiles.
Sefton publishes 31.39% at Medium-or-High against a corrected 0.28%. Flood has
SCORED since v3.9 and banded the map since 11 August. **`--check` cannot see it
- it samples the same mosaic, so the two things it compares are the file and
itself**, which is a new variant of checks-that-cannot-fail: the previous ones
compared zero items, this one has both sides sharing a corrupted input.

### The panel nothing had ever rendered

**Every UK borough panel printed "- undefined only here"** beside a correct
Environment score, from this morning's deploy until tonight. `envCaveat()` reads
the three CONTINUOUS fields, which only `borough-extra.json` carries, and the
sidebar handed it the SCORED record from `matchBorough()`, which never has them.
The measured-input list was therefore always empty and `names[0]` was
`undefined` - a string that exists to disclose a coverage gap instead published
a placeholder.

- It takes a borough NAME and city now and resolves the record itself, exactly
  as `getEnvScore()` does, so the caveat and the score beside it read one holder
  and cannot disagree. **A record argument can always be the wrong record; a
  name can only resolve through the holder that has the fields.** An empty list
  exits early rather than falling through to name itself.
- **It shipped with all 32 gates green because nothing in the suite opens the
  sidebar.** `borough-score-parity.mjs` compares the score out of the registry
  without rendering the panel, so every string beside every number was
  unasserted. `tests/panel-caveat.mjs` renders it and is blocking; proven red
  against the pre-fix tree, where Camden and Middlesbrough both returned
  `undefined`.

### Two process lessons from running the audit

- **The spend-limit gotcha fired.** Verification died at 15 of 48 agents on the
  session limit. It cost no findings, because finders and verifiers were run as
  SEPARATE workflows with the survey checkpointed to disk first - which is what
  that gotcha prescribes. Verification runs last, so verification is what dies.
- **Verifiers downgraded 8 of the first 13 findings and refuted none.** Severity
  inflation by finders is systematic, so an UNVERIFIED row in the report is a
  lead, not a fact.

## 2026-08-29 - the last display-only input, and a constraint that was never one

**Road noise had been derived for every covered city since 2026-08-11, drawn as
a map fill layer, reported by `/v1/environment` - and nothing scored it.** It
was the last input in that state, in a component whose other two had been wired
in three days earlier. Methodology v4.0 makes `environment` air quality 0.45 /
road noise 0.35 / flood 0.20. The persona weights are untouched: this
re-composes the component, it does not re-cut the top-level split.

- **The obvious continuous field is the wrong one.** Two are derived beside the
  band, and `roadNoiseLdenMedian` looks the more plottable. Measured: 41 distinct
  values across 73 boroughs against `roadNoiseAboveWhoPct`'s 69, over an
  interquartile range of **1.7 dB** - a borough-wide median of a 10 m raster
  averages the quiet streets into the arterials. They correlate at 0.931, the
  same signal very differently resolved, and ramping the median 53->63 dB clamps
  **19 of 73 boroughs to a perfect 10**. This is the v3.9 lesson one level down:
  that wave rejected the three-band summary because 68.1% shared the modal band,
  and the median dB is a *second* over-collapse hiding behind a plausible-looking
  continuous number. **"Continuous" was never the criterion; discrimination was.**
- **Both ends of the ramp are the natural limits of a share**, and the threshold
  defining the share is WHO's 53 dB Lden road guideline, not ours. Zeroing at the
  `high` band cut of 66.7% - mirroring what flood does with its own cut - was
  measured and rejected: it clamps 11 of 73 to 0. Flood can use its band cut
  because its distribution is crushed toward zero (median 1.05%); road's median
  is 55.5%, the opposite shape, so the same choice is wrong here.
- **The observed range is 0.44-6.77 and the empty top of the scale is not a bug.**
  WHO's guideline is strict and most urban English addresses exceed it. A borough
  scoring 10 would be one where no address is over it - reachable in a rural
  district, by none of the urban boroughs covered today.

### NYC showed a decibel scale over an empty map, and the gate was intermittent

Found by the post-deploy preflight, which went red on `layers paint only real
data` for NYC alone. **Pre-existing, unrelated to the road-noise work above, and
the aircraft sibling of the three fill layers fixed on 2026-08-11.**

**NYC's aircraft tiles are a REMOTE fetch** from `geo.dot.gov`, measured at
**11.6 s** for a single metadata call on 2026-08-29. Each tile carries
`img.onerror = function () { this.remove(); }`, so a failed tile deletes itself
and the group can be empty a moment after it was populated. Meanwhile
`aircraftScalePainted = true` was set on the line **immediately after calling**
the renderer, before a single tile had loaded or failed. So whenever the upstream
was slow, every tile removed itself and NYC rendered a confident **five-band
decibel scale over nothing**. Measured: tile count 2 at ~200 ms, 0 from 400 ms
onward, still 0 after networkidle, scale shown throughout.

- **The flag recorded that the renderer had been CALLED**, which is the
  "measure the DOM, not the flag" defect in its purest form. It is now set from
  the settle outcome, and `markLayerCoverage()` - which already knew how to hide
  the scale and append "(NO DATA)" - does the rest. A generation token stops a
  late settle relabelling a city the user has since switched away from.
- **A hung tile must not hold the legend hostage.** A request that returns
  neither an image nor an error fires neither handler, so the completion counter
  would never finish and the scale would stay hidden for ever. There is a 20 s
  deadline that reports what is actually on the map instead.

**Three wrong fixes were tried and measured before the right one**, and each
failure named the next problem:

1. *A fixed sleep races a network fetch.* The gate waited `waitForTimeout(1800)`,
   which is why it had been passing intermittently rather than failing honestly.
2. *A stable count is not a settled one.* Waiting until the tile count stopped
   changing still failed 2 runs in 4 - **pending tiles hold a perfectly stable
   count for as long as they are pending**.
3. *Waiting before the toggles waits for the wrong render.* Setting the layer
   flags calls `updateDefraTiles()` again, which resets the flag and clears the
   tile group, undoing any wait placed before it. 3 failures in 6.
4. **An `<image>` element is not a painted surface.** The gate counted elements,
   so a tile whose href had not come back was counted as a surface on the map -
   the checker committing the exact error it exists to catch. Tiles now mark
   themselves `data-loaded` in their own `onload` and both sides count those.
   Per-tile ground truth about the DOM, not the flag under test.

**8 consecutive green runs after the fix**, against 2-3 failures in every 6
before it, and **proven red in both directions**: deliberately, by pointing the
tiles at a dead host while forcing the flag true ("scale SHOWN but a dB surface
is NOT painted"); and organically during the iteration above, which produced
"scale hidden but a dB surface is painted" repeatedly.

### A recorded constraint that was not one

**Leicester and Teesside carried no road-noise or flood band, and `CLAUDE.md`,
`METHODOLOGY.md` and audit finding I6 all recorded that as a property of the
data.** It was not. `fetch_defra_road_noise.py` and `fetch_ea_flood_risk.py` are
both per-city against **England-wide** coverages, both cities are in England,
both have boundary files, and neither appeared in `NO_ROAD_COVERAGE` or
`NO_FLOOD_COVERAGE`. The rasters had simply never been fetched for the two
cities that joined on 2026-08-11. **A measurement recorded without its cause
reads as a constraint** - the sibling of "re-measure a recorded blocker", which
this repo has now paid for four times.

Three of four fetches landed. **Teesside's flood raster did not**: one tile of
eight (the Boulby coastal corner of Redcar and Cleveland, largely North Sea)
renders blank on every attempt across 8 tries, and the fetcher correctly refuses
to cache it - *"a blank render is an outage, not a risk-free area"*, the guard
added for audit C11. A near-all-sea tile and a tile the WMS failed to draw are
indistinguishable to that guard, so Teesside is `partial` (2 of 3) rather than
`measured`. **The guard is right and was left alone**; forcing it would
reintroduce exactly the defect it exists for.

### The floor rose to two, and the documented mitigation did not exist

Adding road noise lowers every borough that HAS road data and leaves untouched
every borough that does not - **so a borough missing an input rises through the
table by standing still**. Measured at the old floor of one: the then-13
single-input boroughs would have moved from a median rank of 41 to **9 of 86**,
and from 3 of the top 20 to **10 of the top 20**, with Teesside holding the top
four places outright on one input of three.

- **`env_single_input()` could not be leaned on, because it has no consumer and
  never had.** Published as `context.environmentSingleInput`, read by nothing -
  not the site, not the area pages, not the extension; the only other reference
  in the tree is a unit test asserting it is `false`. Its own docstring said it
  existed "so ranking surfaces can exclude them", and no ranking surface did.
  Third instance of the `lineStatusAvailable` shape in three days: **a field
  only its producer reads is not a fix**, and a mitigation that was never wired
  cannot justify the floor that depends on it.
- **It is now literal to its name.** `0 < len(scores) < len(_ENV_FIELDS)` agreed
  with the name only by arithmetic accident at two declared fields; at three it
  would report `true` for a borough with **two** measured inputs.
- **The fetches made the floor nearly free.** It excludes Cardiff's four
  boroughs - Wales genuinely has no English road or flood coverage, as it has no
  Progress 8 - rather than the seventeen it would have cost without them.
- **The site's partial caveat is MEASURED, not asserted.** It read
  `data.floodMediumOrHighPct === undefined` and printed "air quality only here" -
  true while flood was the only input that could be absent, and wrong in both
  directions at three: silent for a borough missing ROAD, and claiming "air
  quality only" for one with air and road. `envCaveat()` names the inputs we DO
  have, and `envComponentScores()` is extracted as the single holder so the
  caveat and the score cannot disagree.

### Effect, and the tests that should have existed

Median environment **8.00 -> 6.65** over the 86 boroughs scored under both
versions; mean -1.16, largest fall -2.10 (Darlington), largest rise **+0.50**
(Sefton), 81 fell / 4 rose / 1 unchanged. The fall is new information rather
than a re-basing - it is what counting a real adverse exposure looks like the
first time, and four boroughs rising is the component discriminating rather than
applying a penalty. **The ranking artefact is gone**: the top ten are now all
fully-measured boroughs, and Teesside sits at 12, 21, 35, 47 and 55.

Coverage across the Lambda's 99: **85 `measured`, 5 `partial`, 9 `unavailable`**
(NYC 5, Cardiff 4).

**The three ramps and the floor gained their first direct unit tests.** v3.9
shipped `aq_to_score`, `flood_to_score`, `env_weights_for`,
`env_component_scores`, `env_resolution` and `env_single_input` with no unit test
between them, reachable only through `resolve_query` - so a ramp could be
rewritten and only a borough-level assertion elsewhere would notice.
`EnvironmentComponentTests` adds 18 cases covering all three ramps' published
anchors, the clamps, the isinstance guards, proportional redistribution and both
sides of the floor.

Also: the 99 area pages are rebuilt (they bake their scores), and a stale
comment claiming `plannedComponents` "still names" the DEFRA Daily Air Quality
Index is corrected - that entry left `plannedComponents` at v3.9, three days
before the comment was read.

## 2026-08-27 - a field only its producer read, and a gate nothing ran

**The transport panel rendered an upstream outage as a clean network.** The
Lambda has separated "TfL answered and nothing near you is disrupted" from "we
could not ask" since 2026-08-24, publishing `lineStatusAvailable`. Nothing read
it. The frontend gated the whole section on `lineStatus.length > 0`, so a 403 on
the Status route rendered as NO SECTION AT ALL - stations listed, silence where
the disruption list goes, which is exactly what a clean network looks like.

- **The producing comment is where it went wrong.** It read "consumers can
  upgrade to read the flag; none is required to", which made the second half of
  the fix optional, so it never happened and the field became documentation of
  a bug rather than a fix for one. **A field only its producer reads is not a
  fix.**
- **The notice DENIES the false reading, it does not merely withhold the
  claim.** Silence was already being read as "no disruptions", so omitting the
  good-service claim leaves the same inference standing for anyone who has seen
  the section populated. It also names the upstream and scopes itself: the
  stations above came from a different TfL route that answered.
- **The heading now renders whenever the section is RELEVANT**, so its absence
  reliably means "no lines nearby" rather than being ambiguous.
- **`!== false`, not a truthiness test.** A response cached before 2026-08-24
  has the field `undefined`, which meant "checked" under the old contract; a
  truthiness test would have flipped every stale cached response into a false
  outage claim - the same defect pointing the other way.

### The gate that was in no gate

**`tests/failure-path.mjs` - the file dedicated to "the fallback shipped
untested" - was itself untested.** Not in `preflight.sh`, not in
`package.json`, not in the Makefile. It is now blocking in preflight, pointed
at SOURCE for the reason `responsive` and `a11y` already are: against live it
reds on a tree that has already fixed the defect and stays red until a deploy.

- **It had been dying on Node 24 partway through**, at check 10 of 19: a stalled
  `page.route` handler aborted a route that `unroute` had already handled, and
  the unhandled rejection is fatal. It exited 1, so it read as a FAILING gate
  rather than a crashed one. Sibling of the undici crash that had
  `responsive, source` reporting FAIL on zero pages the day before.
- **A stale selector had been masquerading as a finding for sixteen days.**
  `offline switch to NYC still paints` clicked `.city-btn[data-city="nyc"]`,
  which has not existed in the DOM since the switcher went two-tier on
  2026-08-11 - the chip row renders only the ACTIVE country's cities. The bare
  `catch` swallowed the throw and reported London's 33 boroughs, which reads as
  "the switch ran and painted the wrong city". **A missing control was rendered
  as a measurement of broken behaviour**, and the offline guarantee it guards
  was fine all along: verified by hand, offline NYC paints all 5 via the real
  user path. The failure now NAMES the step it died on, because swallowing the
  throw is what let the selector masquerade.
- **A realistic fixture cannot tell you it was never used.** The new stub used
  a glob that matched nothing, so all three cases were quietly answered by the
  REAL TfL API - and it looked right, because SW11 1AA genuinely is ~420m from
  Clapham Junction on Southern. The route is a URL predicate now and the test
  asserts its own stub answered.
- **An assertion and the copy it checks were one edit apart.** The notice says
  "not a report of good service", so a `/Good Service/i` substring check reds on
  a correct tree. It counts rendered `.line-status` rows instead.

## 2026-08-26 — air quality and flood become a score, not a colour

**Methodology v3.9, deployed and verified live.** Both datasets have been
derived for every city since 2026-08-11, checked by `--check`, drawn on the map
and shown in the panel — and **neither had ever entered a score.** They sat in
`plannedComponents`, so `/v1/score` was advertising as forthcoming two things it
already held.

- **`environment` is the fifth component**, air quality 0.65 / flood 0.35, at
  **0.14 of most personas and 0.18 for `family` and `laterlife`** — the only
  persona weights here anchored on an external *health* source rather than
  buyer-priority research. WHO and COMEAP both name children and older adults as
  air-pollution sensitivity groups, and those two personas map onto that list
  without interpretation. The other six have no group-specific basis and stayed
  at baseline: a weight that differs without a published group behind it is an
  opinion wearing a number.
- **It scores the CONTINUOUS fields, never the three-band map summaries.**
  Measured across all 91 boroughs, 68.1% of the air band and 63.7% of the flood
  band are the modal value — scoring those would have put two-thirds of the
  country on one number. `airQualityWhoRatio` carries 60 distinct values, and it
  was sitting in `borough-extra.json` written by the builder and read by nothing.
  **Data both holders had, that neither read** — the mirror of this repo's usual
  defect, which is data the site has and never loads.
- **Both ramps anchor on published thresholds, not the cohort.** WHO 2021
  guideline → the **UK legal limit for NO₂** (40 µg/m³ = 4× the guideline); flood
  0% → the **10% EA Medium-or-High** cut §7.1 already uses. Anchoring on the
  observed max would be the min-max trap §7.1 rejects everywhere else and would
  rescale every borough the next time a city is added.
- **Coverage 94 of 99**: 77 `measured`, 17 `partial`, 5 `unavailable` — New York
  alone, DEFRA and the EA being UK sources. Cardiff and Nottingham were derived
  **straight into the Lambda with no `borough-extra` entry**, which is correct
  rather than a shortcut: they are backend-only, so there is no site half to
  diverge from, and giving them an entry would trip
  `test_backend_only_cities_are_declared_not_discovered` and force them onto the
  site as a side effect of a data fix.
- **The single-input risk is stated, not discovered later.** 17 boroughs score on
  air quality alone, and **the absent input is not missing at random** — they are
  inland Leicester, Cardiff and coastal Teesside, and flood is plausibly what
  Teesside would score worst on. `context.environmentSingleInput` is published so
  ranking surfaces can exclude them; disclosure alone is insufficient for an
  *ordered* list.
- **A test was inverted, not deleted.**
  `test_air_quality_does_not_enter_the_weighted_score` asserted the opposite of
  this release, and its comment gave the reason — "scoring it would change every
  score ever returned". That was a statement of cost, not a permanent
  constraint. Left alone it would read as evidence the constraint still held.
- **The 14-day notice did not block it.** The signups table holds two rows and
  both are the author's own, so there was no third-party integrator to notify —
  the changelog-as-record basis the previous ten methodology changes used. An
  earlier draft of the docs called it a blocker; measurement disproved that. **It
  becomes binding the moment a first customer holds a key.**

### Two silent defects the work uncovered

- **`write_lambda` could not carry a float**, and **did not know the borough-name
  alias the parity test declares.** `borough-extra.json` keys `Barking`; the
  Lambda keys `Barking and Dagenham`. The propagation searched for
  `'Barking': {`, found nothing, printed one warning among a hundred and carried
  on — which would have left Barking and Dagenham as the one London borough with
  no environment score while its 32 neighbours had one. **Caught only because 159
  was a checkable number** (86 ratios + 73 percentages) and the run reported 157.
  A propagation step that reports what it *did* without reporting what it
  *expected* is one line from the silent-skip class.
- **`responsive, source` was reporting FAIL having evaluated ZERO pages.** A
  `fetch()` in the URL probe read only `res.ok` and never drained the body, so
  undici left the parser paused and Node 24 turned that into a fatal
  `assert(!this.paused)`. The red carried no information and was
  indistinguishable from a real finding — the inverse of a check that cannot go
  red. One line (`await res.body?.cancel()`) took it from 0 to 55 page/viewport
  combinations. Every sibling gate was audited: clean.

### The backlog wave - a vintage roll, a default flipped, six false prices

- **Progress 8 rolled to DfE KS4 2023/24 Revised.** Both holders plus the
  customer-facing provenance string; `--check` is green on 79 boroughs, 0
  differ. **72 of 79 moved, 7 did not, nothing by more than ±0.20** (mean
  +0.008, 33 up / 39 down, none dropped) - currency, not a re-basing. The 99
  area pages were rebuilt, because they BAKE their scores.
  - **The provenance string was the part that could have gone wrong quietly.**
    `score/app.py` carried *"DfE has since published 2023/24 Revised (February
    2025); Sky Score has not yet rolled to it"* - true on Tuesday, false the
    moment the values moved. A partial vintage roll is exactly what the HPI
    gate was written for, one dataset over.
  - DfE renamed the `gender` column to `sex` between releases. The loader takes
    both, and its `len(out) < 100` floor is what turned that rename into a loud
    failure instead of a silent empty extraction.

- **The tabbed mobile layout is now the web DEFAULT at <=900px**, with
  `?tabbed=0` as the opt-out. Measured 375x667: map 34.6% -> 78.7%, visible
  controls 18 -> 14. **The two gates asserting the classic layout were INVERTED,
  not deleted** - and the opt-out is what let the classic path keep its
  coverage. Inverting them bare would have deleted the only test the bottom
  sheet has, on a path that is still live for anyone landing on `?tabbed=0`.
  `native-sim-render.mjs` now asserts both directions and passes both.

- **Professional's published score ceiling was already shipped on all four
  surfaces** - the ROADMAP had it as "DECIDED, NOT YET IMPLEMENTED" for four
  weeks. Seventh stale record found today. But checking it turned up something
  else.

### Six published prices that were wrong, and the gate that could not see them

`FreeTierQuotaDriftTests` matched `"N requests"` and nothing else, so every
abbreviation was invisible to it. Widened to `req/mo` / `req/month` and to
normalise `100k`, it immediately found **six live figures understating real
limits by up to 100x**:

- `api/index.html` in **three** places - the `<meta name="description">` search
  engines display, the page tagline, and the Developer card's price line, which
  read `100 req/mo` while its own body two lines below said 10,000. **A card
  contradicting itself by 100x on the B2B funnel page**, gate green throughout.
- `score-demo/index.html` in **three** places, all describing the shared demo
  key as *"same 100 req/month limit as the free tier"* - wrong twice over: the
  free tier enforces 10,000, and the demo key has had its **own**
  `SkyScoreDemoTier` at 2,000/month since 2026-07-29.
- `score-demo/openapi.yaml` named the wrong plan entirely (`SkyScoreFreeTierKey`)
  at the wrong figure.

Every number was checked against the **live** usage plans, not the template.
The gate now reads the DEMO plan out of `template.yaml` too, because a third
published figure existed that it had no way to allow - and the tempting fix
there is to hardcode 2000, which is how a drift gate stops tracking the thing
it exists to track. Red-proven on an injected figure.

### 2026-08-28 - what the tabbed flip cost, and a tie-break between two languages

**Making the tabbed layout the web default pointed three website gates at chrome
that had shipped in the App Store since 1 June. All three went red.** The block
carried its own confession - *"NOT VERIFIED ON A DEVICE: this whole block is
native-only ... no gate here loads the native shell"* - and it was accurate for
three months. **A flag is not a gate.**

- **The city row hung 229px off the LEFT edge of a 390px phone.** `left: auto`
  with `right` on a fixed flex row sizes the box to its CONTENT, so ten UK
  cities came to 758px - unreachable, and unscrollable too, because a box as
  wide as its content has nothing to scroll. Mirror image of the 2026-08-11
  strip defect. The block was sized when its comment said *"at most two chips"*;
  the UK tab has held ten cities since 2026-08-11 and nothing re-checked it.
- **Bounding it moved the chips UNDER the search card**, which is a different
  defect wearing the same clothes. `.city-selector` sits in `#map-container`
  (z-index 1) and the card sits in `.sidebar` (z-index 2), and **an inner
  z-index of 4 cannot lift a child out of a parent stacking context that
  loses**. `elementFromPoint` returned `INPUT` at the centre of the first three
  chips - covered, not clipped, and only a hit test can tell those apart. The
  row now has its own band above the card: country, cities, then content, which
  is the order the classic layout and the desktop already use.
- **Three SERIOUS contrast failures in the bottom nav, none ever evaluated by
  axe.** The SELECTED tab label was worst at **2.60:1** - `--orange` is a fill
  colour, not a text colour. Inactive labels were `--dark` at `opacity: 0.5`,
  3.44:1, because **opacity dims text against its background and takes the
  contrast with it**; an inactive state built out of opacity cannot be read at
  10px. `#search-hint` was 3.05:1 the same way. Replacements were chosen by
  measurement: `--orange-ink` 5.10:1, `--mid` 5.75:1.
- Five comments were orphaned by the flip, one of them contradicting a line ten
  below it in the same function. Corrected in place.

Result: `every city switches` 9 of 22 failing -> 22 green, `responsive, source`
14 of 55 -> 0, `WCAG source scan` -> clean at both viewports.

### The same score, rounded two different ways

**Python's `round()` breaks halves to EVEN; JavaScript's `Math.round()` breaks
them UPWARD** - and this repo computes every score in both. That made an exact
`.x5` tie the one input on which the two holders disagree by construction.

It surfaced through a passing-then-failing invariant: `live_weights_for`
renormalised a COMPLETE set of weights, which is arithmetically a no-op and is
not one in floating point, because the declared 0.35/0.30/0.25/0.10 sum to
`0.9999999999999999`. Every weight came out ~1e-16 heavy. Harmless everywhere
except on a borough sitting exactly on a rounding boundary - and the 2023/24
Progress 8 roll put **Bath and North East Somerset** exactly there.

- Removing the noise is correct and was one commit away from **publishing two
  different scores for the same borough**: banker's rounding sends BANES to 5.8
  while the site says 5.9.
- `round_1dp()` is now the single holder of the tie-break, matching
  `Math.round()` exactly including negatives. **Measured across all 792 persona
  x borough combinations: zero published scores moved.**
- The invariant test was re-implementing the rounding beside the weighting, so
  it had been asserting a convention it did not mean to assert. It calls the
  helper now; `TieBreakRoundingTests` covers the tie-break on its own.

### One provenance string the roll missed

**Greater Manchester still read "Progress 8, 2022/23, same release and year as
London"** while London read 2023/24 Revised - false, and self-contradicting
inside one sentence. The notes above had just congratulated the roll for
catching exactly this class in London. Fourth instance of mirrored strings
drifting on the next edit.

Converted to a gate rather than a note: `ProvenanceVintageTests` scans every
string in `CITY_PROVENANCE` for `Progress 8, <vintage>` and fails on any that is
not the declared one, with a companion test proving it compared something.
Red-proven; it names the path. `scripts/preflight.sh` also had the vintage in a
STAGE LABEL, leaning on "2022/23 is the TERMINAL vintage until ~2027" as the
reason drift did not matter - the exact claim this roll disproved.

### The flag that skipped eleven gates it had no reason to skip

**Shipped and verified live before this was found**, which is the point: the
wave above was deployed on the strength of an offline `--skip-e2e` run reading
`RESULT: PASS`.

`--skip-e2e` was a block wrapper around **fourteen** blocking stages. It printed
`SKIPPED` for **two**, printed nothing for the other twelve, and then printed a
bare `RESULT: PASS`. Its own usage line said "skip Playwright (hits the live
site)".

- **Eleven of the twelve it hid never touch the network.** `local smoke`,
  `degraded + offline fallbacks`, `locator inset`, `selector tiers`, `every city
  switches`, `map fits its box`, `UK city panel`, `area pages carry real data`,
  `layers paint only real data`, `responsive, source` and `WCAG source scan` all
  serve the WORKING TREE over a local server - and several were *deliberately
  split* from a live-pointed sibling so they would gate the deploy. Skipping
  them for "hits the live site" is backwards.
- **Only three need a network**: the Playwright suite, whose baseURL is
  CloudFront; the extension e2e, which calls live `/transport` and `/nhs`; and
  `area pages match the live API`, the only gate in the suite that can see a
  site/API divergence.
- **The five it hid hardest are the ones that caught every defect in the tabbed
  flip** described above. The offline pass taken as evidence the tree was clean
  had not walked that chrome at all.
- `net_check()` marks the three per stage rather than wrapping a block, so a
  skipped stage still prints its own line **in its own position**. A stage that
  vanishes from a report is indistinguishable from one that passed - which is
  how twelve went unnoticed. A run with anything skipped now reports
  `RESULT: PASS (INCOMPLETE - network stages skipped)` and names them.

Report goes from 20 stages to 32, all green. **Audit a flag by what it skips,
not by its name**: both the name and the comment were accurate once, and the
stage list grew underneath them.

### Later still - the trade-mark search that had blocked three workstreams

- **The recorded reason CUBITT33 was "borderline, not clean" dissolved on
  measurement.** Both class-9 registrations treated as blockers were read off
  the IPO register: **UK00004145719 "Cubitt"** is owned by **Fyne Audio Systems
  & Technology Ltd.**, a Scottish hi-fi maker, class 9 only, for *loudspeakers,
  soundbars, headphones*; **UK00003649225 "33"** is class 9 only for *guitar-amp
  modelling plug-ins and effect pedals*. **Neither is in class 42**, which is
  ours. Fyne Audio's other marks are S-Trax and Vintage Monarch - loudspeakers
  again.
- **The error was reasoning from a class NUMBER instead of a specification.**
  Class 9 holds downloadable software, loudspeakers, fire extinguishers and
  diving suits. "Occupied in class 9" was a label doing a measurement's job, and
  the measurement took ninety seconds - while blocking the Play Store, cold
  outreach and an Ummah Build listing for nineteen days.
- **This is NOT a clearance search and must not be read as one.** Two marks
  read; no word-level sweep for other Cubitt-formative marks, no class-42 check.
  The rule is unchanged: **attorney opinion, never file first.** What it does
  establish is that this candidate's nearest neighbours make speakers and guitar pedals.

### Also - two auth claims that had gone false

- **`CLAUDE.md` still listed `/v1/regions` and `/v1/changes` as API-key gated.**
  Both answer **200 with no key**, verified live. `template.yaml` and the
  `handle_regions` docstring were corrected on 2026-08-21 and **this line was
  not** - so the falsehood survived in the file sessions actually read.
- **`handle_options()` justified open CORS with a reason that had gone false** -
  "the GET/POST are API-key gated". Three GET routes are not. The conclusion
  still holds for the real reason (CORS is a browser control and does nothing
  against server-side calls), so the docstring now says that instead. **A stale
  justification is worse than none: it reads as evidence the question was asked
  recently.**

### Later the same day - the two guards behind the guards

- **The FIFTH inline copy of the noise-row range check is folded in.**
  `_plausible_from_row` called itself "ONE holder, four callers" and was telling
  the truth about the four ROW-based fields, while the tail of
  `_lookup_lden_raster` - same table, same quantity - kept its own copy, and
  that function's sibling docstring said so outright. **A holder that names its
  callers can still be missing one; count the copies, not the callers.** It was
  the copy that would have drifted next, being the only one on
  `calc_postcode_quiet`'s sentinel path. Now `_plausible_value`, red-proven:
  neutering it fails **14 tests across both tiers**.
  (I reported this closed earlier in the day having misread the consolidation.
  It was not.)
- **Progress 8: the "terminal vintage" claim was wrong by one year, and 2023/24
  has been sitting unrolled since February 2025.** Progress 8 needs a KS2
  baseline and the cancelled sittings were 2020 and 2021, so the cohorts without
  one are KS4 **2024/25 and 2025/26** - not 2023/24, whose cohort sat KS2 in
  2018/19. Verified against DfE's own release pages rather than reasoned about.
  **Costed rather than guessed: 72 of 79 boroughs would move, none by more than
  ±0.20**, mean +0.008, 33 up against 39 down, none dropping out. The roll is
  deliberately NOT taken (it changes published scores and needs the 99 area
  pages regenerated); the unknowns are removed so it is now a decision.
  DfE renamed the `gender` column to `sex`, which the loader now accepts - and
  its `len(out) < 100` floor is what turned that rename into a loud failure
  rather than a silent empty extraction.

### Also shipped

- **The tabbed mobile layout is live behind `?tabbed=1`, default OFF.** Map
  34.6% → 78.7% at 375×667, visible controls 18 → 14. The native-only gate was a
  hedge against a design that "never shipped to either store" — iOS 1.0.21
  carrying it went live 1 June, so the condition expired three months ago. Both
  gates asserting the classic web layout still pass untouched; making tabs the
  default means inverting them deliberately.
- **`applyTabbedLayout()` must run on resize.** It originally ran once at parse
  time, so opening at desktop width and narrowing — DevTools device mode, a phone
  rotating — left the class unset and the flag looked like it did nothing. A
  width-gated class evaluated once is load-time-gated.
- **`MSYS_NO_PATHCONV=1` is required on CloudFront invalidation paths.** Git Bash
  mangled `'/index.html'` into a Windows path and the batch was rejected **after
  all four upload stages had already succeeded** — objects live, cache not
  cleared, which is the worst half to lose quietly.

## 2026-08-23 (later) — the map is the landing surface on phones again

**The bottom sheet auto-opened over the map below 640px, and that was the tail
of a half-finished fix.** Apple rejected build 19 under Guideline 4.0 on
2026-05-18 because auto-opening **hid the map** on an iPad Air; the same-day fix
moved the threshold from `<=900` to `<=640`, which gave iPad portrait its map
back and left phones with exactly the behaviour the reviewer had objected to.
**The line was drawn where the rejection stopped, not where the reasoning did** -
Apple only tested an iPad, and the surviving phone behaviour was then recorded in
`CLAUDE.md` as *"deliberate ... carries an Apple Guideline 4.0 rejection scar"*,
which reads as though Apple had required it.

| Viewport | map at boot, before | after |
|---|---|---|
| 320x568 | **12%** | **61%** |
| 375x667 | 12% | 67% |
| 390x844 | 12% | 74% |
| 414x896 | 12% | 75% |
| 700x900 | 71% (already peek) | 71% |

Nothing is lost by peeking: the peek height is 220px **precisely so the search
box is reachable without tapping the handle**, and `revealSheetIfMobile()` still
auto-opens when a result lands. The discoverability argument that chose
auto-open is about a RESULT being missed, and at boot there is no result. Native
is unaffected - `.is-native .app > .sidebar` sets `transform: none !important`.

**Three collisions were invisible until the map became the landing surface.**
All measured with `elementFromPoint`, not eyeballed:

- **`.first-hint` covered the title, the country tabs and the top zoom button**
  at every phone size. It sat at `top: 24px` while the band y 8-148 is entirely
  chrome. Moved below it.
- **`.site-footer`, `.map-legend` and `.layer-toggles` are all bottom-anchored
  in `#map-container` at `z-index: 10`**, and the footer stands 34-72px tall
  depending on how its links wrap - so it had *always* run through the other
  two. At 901x800 it drew "AREAS PRIVACY" across the LABELS toggle, which was
  genuinely unclickable, and "FOR DEVELOPERS" across the legend's "75+ dB".
  `--footer-inset` is **measured**, because a constant is right at one width and
  wrong at every other. The 901-1366 band needed it too - and that block's own
  comment claimed the footer inset existed *"to clear the layer-toggle band"*.
- **The legend's cap has to clear the NAVIGATION, not just the viewport.**
  `100dvh - 248px` fitted the screen and still grew up through the country tabs
  and the first two city chips.

**The audit that should have caught all of it only ever asked about POSITION** -
is the page wider than the viewport, and is a control past the horizontal edge
with nothing to scroll it back. Three detectors added, **each of which found a
live defect on its first run**:

1. **COVERED** - `elementFromPoint` at a control's centre, the question a finger
   asks. Found the hint and the footer collisions.
2. **CLIPPED ABOVE** - the vertical twin of stranded. A 711px legend rendering
   from y=-374 was neither overflow nor past the horizontal edge.
3. **A legend-open page state** - every entry was judged in its LANDING state,
   and on a phone the legend ships collapsed, so detector 2 could not see the
   defect it was written for. **Proven: removing the legend cap left the audit
   reporting all 45 combinations clean.** Adding it took the run to 55
   combinations and immediately found the nav collision above.

Two exemptions are **tested rather than named**: a control parked outside its
own scroller is a scroll case (the city chips, whose strip fixed the 2026-08-11
untappable-chip defect and must not now be failed for it), and an element that
returns into view when focused is the skip-link pattern. The second needs the
transition suppressed - `.skip-link` animates `top` over 0.15s, so a rect read
straight after `focus()` reports the position it is *leaving*, which is how that
exemption failed on its first run and flagged the skip link at all ten viewports.

**`city-switch.mjs` runs at two viewports now, phone first.** It had run at
1440x900 only since the day it was written to catch six cities that threw on
selection - so it had never switched a city on a phone, where the scroll strip,
the sheet, the toggle popover and the collapsed legend are all driven by
JavaScript that does not run above 900px. 11 cities x 2 viewports = 22 switches.

**A first reading was wrong and is recorded because it nearly shipped.** A hit
test reported every map control unclickable at every phone viewport. It was the
harness: it never dismissed the first-run hint or collapsed the sheet, which is
what a person does. Doing both, city switching worked throughout. The screenshot
disagreed with the measurement, and the disagreement was the signal.

**Deployed and verified from the origin**: sha256 match, drift 0 of 16, and the
responsive audit against **live CloudFront** reports 55 of 55 clean.

## 2026-08-23 — the legend stops describing bands that are not on the map

Three leftovers from the 21 Aug audit, closed and deployed. **Two of the three
were recorded inaccurately, and one was the exact inverse of the code.**

**41 of 99 rendered legend band rows described a band no borough on that map
carried.** The three fill-layer titles have been measured since 11 August -
"(NO DATA)" is appended from what the render produced - but the three swatches
under each title were never checked against anything. Leicester and Teesside
showed six confident colour swatches, three road and three flood, beneath two
titles already reading "(NO DATA)". That is the same defect the aircraft decibel
scale was fixed for on 11 August, sitting untouched in its three sibling layers.
`markLayerCoverage()` now hides a row whose band painted nothing - hiding rather
than dimming, because `paintBoroughLayer` omits a borough it has no reading for,
and a legend that keeps describing the omission is the label being quieter than
the map.

**The `excellent` air-quality band was recorded backwards, in two documents, for
eleven days.** `HANDOVER.md` and `ROADMAP.md` both had it as a band "the legend
advertises that no UK borough can occupy". The legend never advertised it:
`#legend-aq-group` carried three rows while `repaintFillLayers()` carried four
colours, so `#16a34a` was the one band the map could paint with **no row to name
it** - four shades off GOOD's `#22c55e`, and therefore readable as GOOD. The
over-claim was the painter's, and the correction was a swatch to ADD. It fires
for none of our 91 urban boroughs and for 59.2% of DEFRA's national cells, so a
row that hides itself when empty makes the question moot: it appears by itself
when coverage leaves the city cores. `FILL_LAYER_COLOURS` is hoisted out of
`repaintFillLayers` so the painter's keys and the legend's `data-band` rows are
two lists a gate can compare; while they were a function-local and static markup,
nothing could.

**The extension's `LONDON_BOUNDS` caveated a section deleted seventeen days
earlier.** Its own comment read "TfL's StopPoint API only knows about London, so
a Manchester listing would come back with zero stations" - and the transport
section came out of the extension on 6 August. It was repurposed to noise
coverage without the geography being re-asked, and **a bounding box is not
containment, fifth instance**. Verified live rather than reasoned about: Watford
`WD17 2RA` and Dartford `DA1 1DR` sit inside the rectangle while
`/v1/environment` answers "outside every city Sky Score covers", so the caveat
was hidden exactly where it was true; `M3 4EN` sits outside it and is a covered
city, so it was shown exactly where it was false. Watford also returns a
**measured** `roadNoiseLdenDb` of 55.2, contradicting the caveat being
suppressed. `coverageCaveat()` reads `aircraftQuietBasis` off the response, the
only place the answer exists. **The e2e was asserting the defect** - it checked
that Manchester received the London-shaped caveat - the fourth instance here of a
passing test that reads as evidence.

**d3 out of `<head>`, measured rather than argued.** The 22 Aug audit parked this
"for a session where the change can be watched", and was right to refuse
`defer`: deferred scripts run after the parser and therefore after the inline
script, so every top-level `d3` reference in ~8,400 lines would break. Moving the
tag to the foot of `<body>` immediately above that inline script changes
execution order not at all. Emulated 3G, five runs each, median: **first
contentful paint 3592 -> 1124 ms**, d3 arrived 3580 -> 3797 ms, map drawn 8614 ->
8698 ms. The counter-measurement is the important half - moving a script out of
`<head>` lowers its fetch priority, so first paint could improve while the thing
people came for arrives later, and +84 ms is inside a ~110 ms run-to-run spread.
**A preload whose `as` or `integrity` does not match its consumer is silent**:
the browser fetches the file twice and everything still works, doubling the bytes
on the one resource the change exists to make cheaper. `smoke-local` counts the
requests and asserts exactly one; proven red with `as="fetch"`.

**A gate hardened by watching it verify the deploy.** `check_deploy_drift.sh`
counted its comparisons and never asserted the count, and printed **nothing** on
success - so a run comparing all sixteen surfaces and a run whose loop never
executed produced identical output and both exited 0. Noticed only because it
went from one line to none, which is what it would print having died early.
Fourth instance of that shape here, and the first in the advisory tier. **A
success path that prints nothing cannot distinguish agreement from absence.**

**Counts corrected, found by re-measuring rather than by any check.** `README.md`
said *11 UK city-regions* where the live `/v1/regions`, the Lambda and the
deployed `pricing.html` all say **12** (94 UK boroughs) - it was missed by the
22 Aug sweep that fixed the two funnel pages. And liveability coverage read **78
of 86** in README and EXPANSION; the live figure counted through the Lambda's own
`live_resolution()` is **84 of 99**, stale since Leicester and Teesside shipped
on 11 August, hours after v3.7 set the original number. The dated v3.7 entries in
this file and in `METHODOLOGY.md` are left alone: they are records of what that
change achieved, and retro-editing history is worse than a stale present tense.

**The legend did not fit a phone, and no gate could see it.** Measured at
390x844: the expanded legend was **711px tall and rendered from y=-98**, so its
top was off the screen and its bottom was under the sheet; at 320x568 it started
at **y=-374**. Opening it on a phone gave a fragment of prose mid-sentence,
overlapping the SKY SCORE wordmark, with the road, flood and air-quality legends
below never appearing at all - so the morning's work was invisible on mobile.

The composition decided the fix: **383px of the 711 was the aircraft group**,
whose five dB swatches are only ~70px of that. The rest was one 120-word
provenance paragraph. A scrollbar is the wrong answer to a legend that is mostly
not a legend. Folded into a `<details>`, the same treatment the extension panel
gives its own caveats. **711 -> 458px**; it now fits at 390 and above for every
city. At 320x568 London with all four layers on is still 122px over - improved
from 374, not resolved - while Teesside and South Yorkshire fit at 255 and 296px.

**`responsive.mjs` passed throughout**, because it asserts no horizontal overflow
and no control past the viewport edge with no scrollable ancestor. **An element
clipped off the TOP is neither.** And `city-switch.mjs` and `uk-city-panel.mjs`
both run at 1440x900 only, so nothing in the suite had ever opened the legend on
a phone - the same shape as the 11 August defect where nothing had ever clicked
a chip, one layer along.

**A first reading of the mobile state was wrong and is recorded here because it
nearly shipped as a finding.** A hit test reported every map control unclickable
at every phone viewport. It was the harness, not the product: it never dismissed
the first-run hint or collapsed the sheet, which is what a person does. Doing
both, city switching works at 320 and 390. *Reproduce the user's path before
reporting a user-facing defect.*

**A CRITICAL WCAG violation that presented as flake.** The source scan reported
`select-name` on `score-demo/api-docs.html` during a full preflight, then passed
three times clean. Swagger UI renders its server `<select>` unnamed, and the page
has patched that since 27 July - but from `onComplete`, which fires **after** the
element is inserted, leaving a window in which it exists unlabelled. The scan was
racing the same window from the other side and usually lost harmlessly: it ran
before the spec fetch resolved, found a page Swagger had not touched, and
reported OK. **That page was effectively unaudited, and the run that caught the
real defect was the anomaly rather than the error.** The observer now attaches
before render; the scan waits on an independent render signal and treats "never
rendered" as failure. Was ~1 run in 4; now 3 of 3 red with the label removed and
3 of 3 green with it restored.

The a11y scan also opens the new legend disclosure before scanning. axe does not
evaluate a closed `<details>`, so without that the fix would have moved a block
of text **out of the audit** - the same defect fixed hours earlier, when the
EXCELLENT swatch was hidden in every city and never scanned. **Making something
smaller must not make it unaudited.**

**Deployed and verified from the origin**, not from the deploy's exit code. Two
deploys: `index.html` in the morning, then `index.html` + `score-demo/api-docs.html`
in the afternoon. Both invalidations were waited to completion, sha256 matches on
every surface, `check_deploy_drift.sh` reports **all 16 in sync**, and the live
page was smoke-tested from CloudFront including that the d3 preload does not
double-fetch in production. **15 commits pushed to origin** - the branch had been
14 ahead and local-only since 22 August.

## 2026-08-22 — ten Important findings, and four gates that could not have caught them

Closed 10 of the 14 Important findings and 10 Minor ones from the 21 Aug audit.
Deployed and verified from the origin: four Lambdas via SAM, six public surfaces
via S3 with a completed CloudFront invalidation. **The live responsive audit went
from 10 failing page/viewport combinations to 0.**

**Three findings were larger than the audit recorded, and one figure was wrong in
the reassuring direction.** All four were found by measuring, not by reading the
finding.

**The legend headings were 1.00:1, not 1.22.** Three of them rendered
`var(--dark)` #141414 on a `rgba(20,20,20,0.92)` pill - the same colour as their
background, invisible on every phone since the layer legends shipped. The colour
sat in an inline `style` attribute, which no selector can outrank, so the
`@media` override written specifically to fix it had never applied. The a11y gate
had gained a mobile viewport on 12 Aug for exactly this defect and still could
not see it: on a phone the legend ships `aria-expanded="false"` and axe does not
evaluate hidden elements. **Adding a viewport is not the same as reaching the
state.**

**I8 was three pages, not one.** `privacy.html` was 149px over at 320, but
`changes.html` scrolled the WINDOW **402px** at five viewports and was not in the
finding at all, and `score-demo/status.html` overflowed at 320. `changes.html` is
the interesting one: it already had `overflow-x: auto` on a wrapper measuring a
correct 272px box, and every over-wide element had a clipping ancestor. The cause
is `position: sticky` on `th` - a stuck element is not clipped by its scroll
container when the document scrollable region is computed. `contain: paint` was
the only one of five candidate fixes that worked, and it keeps the sticky header
rather than trading the feature for the fix.

**`/nhs` asserted absence over 35.4% of its own bounding box.** `in_bundle_area()`
tests a rectangle reaching into Surrey, Kent, Essex and Herts. Sampled on a 24x24
grid, 204 of 576 points had no bundled service within 1500 m and were published
as `available: true` with three empty lists - "we checked, there is no GP near
you". The Overpass branch beside it, facing the same gap, returns fallback links
and `available: false`: one branch admitted ignorance, the other asserted
absence, for identical missing data. Verified live after the deploy - that
coordinate now returns three NHS search links.

**I5 was three gates, two of them blocking.** `build_hpi_prices.py --check`
printed `0/0 agree` on an empty registry and returned 0, and `--all` over an
empty city list is `sum(())` == 0 == PASS. `build_progress8.py` skipped every
city whose boroughs carried no p8. **The floor is per-unit rather than global,
because a global one is not enough:** renaming a single city's marker leaves 104
of 114 bands still comparing.

**Every gate that was widened found a defect nobody had reported - three for
three.** Opening the legend found the sheet footer link at 2.60:1. Widening the
responsive audit past the homepage found two more broken pages. Correcting the
demo page's quota copy found that `FreeTierQuotaDriftTests` opens by saying the
free-tier numbers live in five places and only one is enforced, then asserted
exactly one of the other four - while `template.yaml`'s own list of mirrors
omitted the file that had drifted. `score-demo/index.html` was advertising **100
requests/month against a plan enforcing 10,000**, and selling a batch multiplier
the gateway answers with 429, on the page prospects use to try the API.

**Also:** EPC published an unparsed band as `rating: 0` / `averageBand: 'G'` -
worse than any real G - from a `.get(band, 0)` sitting ten lines below a guarded
lookup of the same value. Postcode attribution was per-container rather than
per-request, so one NSPL hit credited ONS in every later response from that
container. Every Lambda timeout was above API Gateway's 29s integration cap,
including the Globals default, and at `Timeout: 45` `/nhs` could not reach its
own fallback branch inside the caller's window - **raising a timeout past the cap
silently disables the fallback beneath it.** `/v1/changes` is unauthenticated and
rebuilt a 114 KB body per call to return identical bytes; it is memoised now,
with `generatedAt` deliberately left out of the cache. The extension deleted its
own aircraft caveat whenever a basis string existed, could print "Live data
unavailable" and "None found nearby" one line apart, had **no `.focus()` call at
all** (so opening or closing the panel dropped a keyboard user to `<body>`), and
carried a focus ring at 2.75:1 and a licence attribution - required by OGL and
ODbL - at 2.97:1.

**Examined and deliberately not changed:** the EPC band swatches (the official
ramp, which WCAG 1.4.11 exempts as essential, and the columns already carry their
letters, so the finding's premise was wrong) and `d3.v7.min.js` without `defer`
(a real 280 KB cost, but the inline script spans most of `<body>` and deferred
scripts run after it).

21 tests added, every one proven red first. 534 -> 555.

## 2026-08-21 (late) — three layers stop describing data that is not there

The last three audit criticals. Every critical in `AUDIT_REPORT.md` is now
closed, deployed and verified against the live site.

**C9.** The aircraft legend's five decibel bands are static markup while
`updateDefraTiles()` paints a dB surface for London and NYC only, so nine cities
carried a scale describing a surface that is on the map at no zoom - worst in
South Yorkshire, whose own title reads "AIRCRAFT NOISE (NO AIRPORT)" directly
above five confident decibel bands. `markLayerCoverage()` was written in August
to prevent this and covered road, flood and air quality; the aircraft group was
left out of the fix made for its three siblings. The scale is now HIDDEN rather
than relabelled, because "(NO DATA)" above five bands is the map still being
louder than the label.

**The gate mattered more than the fix.** `layer-honesty.mjs` found two bugs in
that fix, in opposite directions: West Midlands inherited New York's `true`
because the flag outlived the city switch - and it is the city selected
immediately after NYC, so every other city passed - and then NYC rendered a
hidden scale over its own painted tiles, because the legend is drawn before
`updateDefraTiles()` runs. A gate reading `aircraftScalePainted` would have
agreed with both. It measures the DOM on both sides instead.

**C10.** `points_within()` returned `0.0` when the station or GP index was
EMPTY, so `transport_band` answered 'poor' and `health_band` answered 'moderate'
for every borough in the country. `transport` is 0.25 of liveability and
`--write-lambda` copies the value into the score Lambda, so both holders carried
the same wrong number and `test_borough_data_parity` stayed green comparing them
to each other. The file-exists guards could not see it: a NaPTAN export with a
renamed column opens, parses, and yields nothing.

Not "treat 0 as None": a POPULATED index with no station near a borough is a
measurement of 0% and must still band 'poor'. Only an empty index is unknown.

**C11.** `(255,255,255,0)` is a known colour meaning "not in any modelled risk
polygon", so a fully transparent render passed `classify()` without raising and
became 100% code 0 - low risk, fully surveyed. Every way that service fails
while still returning a valid PNG produces that exact image. And it was
permanent: the 4 MB `.npy` defeats the `st_size > 200` re-run skip. Blank
classifications are now retried and never cached.

**Two claims corrected against measurement rather than reread.** The legend said
"DEFRA expects Round 5 around 2027" in two places - the static markup and the
registry copy `applyCityChrome()` swaps in. The five-year END cycle is
documented; that expectation is not, so both now say Round 5 falls due in 2027
and that DEFRA has published no date.

And a recorded blocker was already closed. `CLAUDE.md` said six orphaned log
groups remained, one holding raw emails from June and July, needing console work
this IAM user could not do. Measured: **8 groups, one per live Lambda, all at
30-day retention, zero orphans** - and `flightmap-dev` does hold
`logs:PutRetentionPolicy`, lacking only the delete verbs.
`DRAFT_security_retention_passage.md` asserted the opposite and is corrected.


## 2026-08-21 (evening) — the distribution half: capture, quota, badge, pages

Four of the six cowork findings, built and deployed.

**D5.** The postcode panel is the highest-intent moment on the consumer site and
collected nothing. It now carries a short notify form posting `source:'consumer'`
to the existing `/v1/signup`, which records the address and skips key issuance
entirely - a consumer must not come out of a postcode search holding an API key.
What it promises is deliberately small: a note when the data refreshes, roughly
quarterly, because there is no SES in this stack and outbound mail is currently a
person and Gmail. `privacy.html` gains the purpose, its lawful basis and the
deletion route, and says the notes are sent by hand.

**D1.** The free tier was 100 requests/month because batch multiplied each one by
100. That was the only lever available in July and it closed the wedge. Today's
per-method `RateLimit: 0` is a better one: the free plan now refuses batch, so
requests equal scores and the quota carries the intended **10,000** directly -
same entitlement, a hundred times more calls to spend it in.

**D2.** An embeddable SVG badge at `GET /badge?postcode=`, unauthenticated
because it renders inside an `<img>` on pages we do not control. An `<img>` and
not a JS snippet: portals run strict CSP and a third-party script is the first
thing blocked, so the badge would fail silently on exactly the sites worth
appearing on. It reuses `resolve_query`, so it cannot show a score `/v1/score`
would not - verified live at 7.1 for SW11 1AA, matching exactly.

**D4.** 99 generated borough pages plus an `/area/` index, and the sitemap goes
from **8 URLs to 108**. Every figure comes from `resolve_query` and the two data
holders; absent fields are omitted rather than defaulted. The pages carry no
`<script>` tag at all, which is the point - the map is client-side, so a crawler
previously got a shell.

Three new blocking gates, each proven red: `demo-key-scope` (asks the running
API whether rate-0 denies, because the template cannot answer that),
`uk-city-panel`, and `area-pages` (asserts content and sitemap agreement in both
directions, including that no two pages share a fact block).

Two bugs found by verification rather than by review. The consumer duplicate path
fell into the B2B 409 and told people about an API key they never had; the unit
test was green because it drove the race branch instead of the common one. And
the page generator read `app.BOROUGH_EXTRA` behind a `hasattr()` guard - an
attribute that does not exist - so all 99 pages silently lost crime, schools,
transport, healthcare, road noise, air quality and flood, and still passed
`--check`. A defensive guard turned a wrong attribute name into a quietly worse
product.


## 2026-08-21 (later) — audit: TfL User-Agent, an unkept promise, four false claims

Full audit, first since 2026-08-12. Three parallel agents, then every Critical
re-verified against a primary source before it was recorded. 11 critical, 14
important, 12 minor in `AUDIT_REPORT.md`.

**`/transport` had never returned a line status.** `fetch_line_status` sent only
an `Accept` header while `fetch_nearby_stations`, eleven lines above, has always
sent a `User-Agent`. TfL answers 403 to urllib's default `Python-urllib/3.x`, the
403 is caught, and `lineStatus: []` is served under `available: true` - an empty
disruption list being indistinguishable from "every line running normally". Live,
Oxford Circus returned 5 stations and 0 statuses; the same TfL URL gives 403
without the header and 200 with it. A suspended Central line rendered as "no
disruptions" for the endpoint's entire life.

The test could not see it, **and the first fix did not make it able to**:
`test_success_response` asserted `"lineStatus" in body`, which `[]` satisfies, so
teaching the mock to raise 403 left the suite green. It now asserts the list is
non-empty, red-proofed by reverting only the `Line/Status` header.

**Ten cities promised live crime data from `data.police.uk`.** The host appears in
`index.html` exactly ten times, all of them that sentence: no fetch, no handler,
and absent from `connect-src`, so a request would be CSP-blocked if one existed.
The strings and the registry field are gone - a field on ten cities and absent on
the eleventh fails key parity, so it had to leave whole.

**`api/index.html` said "verbatim from the live API, 4 August 2026"** over a
payload reading `methodologyVersion: 3.8`. The API returned 3.5 that day; 3.8
landed on the 11th, and 3.8 is the release that rescaled the aircraft ladder
producing the `quiet` value beside it. Relabelled as illustrative.

**Four places claimed `/v1/regions` is key-gated. It is not** - HTTP 200, 4.9 KB,
no key. Corrected in `CLAUDE.md`, `README.md`, `PROJECT_DOCUMENTATION.md`, the
`handle_changes` docstring and the `template.yaml` comment. The docstring is the
sharpest case: an earlier version had it right and was "corrected" into the
falsehood. Whether it *should* be gated is open (`AUDIT_REPORT.md` I1).

**A recorded finding was corrected rather than closed.** The `excellent`
air-quality band was down as one "no UK borough can occupy". Over 254,904 DEFRA
PCM cells, 59.2% clear both WHO guidelines and the PM2.5 median is 4.43 against a
guideline of 5.0. The band is reachable; our coverage is 86 urban boroughs.

Also corrected against measurement: road noise and flood are **not** derived for
every city (Leicester 0/8, Teesside 0/5), and `privacy.html` carries the 30-day
retention wording, not the indefinite one.

Left open deliberately: the public demo key reaches `POST /v1/chat` and
`/v1/score/batch` because **API Gateway usage plans authorise per stage, not per
route**. That is an auth-architecture choice, not a patch.


## 2026-08-21 — /v1/environment derives its city; road Lden gains a ceiling

**`/v1/environment` answered every UK coordinate with London's geometry**
(A-0812-U1), from the day it shipped on 2026-08-06 until today. The call was
`calc_postcode_quiet(lat, lon, 'london', postcode_clean)` with the city as a
string literal. The endpoint is unauthenticated and the public browser extension
renders it as `10 − quiet`, which made it the most widely-readable number the
product published.

Reproduced before fixing, because a prior audit had recorded it as "live impact
NOT reproduced": **M22 5RX**, 1.2 km from Manchester Airport's runway, returned
`aircraftQuietEstimated: 10.0` — the top of the scale — against **2.0** under
Manchester's own geometry. The earlier attempt failed because postcodes.io's
reverse lookup defaults to a **100 m radius**, so an airport coordinate returns
`result: null`; that read as "the finding is wrong" and was not.

**The wrong city always flatters.** Every term in `calc_postcode_quiet` is
distance-gated, so a geometry that does not contain your airport cannot be loud
about it. Measured over 6,000 sampled live NSPL postcodes: 94.0% unchanged, 4.9%
changed, and **291 of 291 changed readings moved louder — zero quieter**.

Three parts to the fix. `reverse_geocode` now returns the LAD code that was
already arriving in the same postcodes.io payload and being discarded.
`derive_city()` is extracted as the single holder of LAD→city and `resolve_query`
delegates to it, so the two call sites cannot drift. For the **68% of live UK
postcodes outside every covered city**, the estimate is the loudest of all UK
geometries rather than London's — safe there specifically because `/v1/score`
404s those postcodes, so there is no per-city answer to contradict, and a maximum
cannot under-report. The coverage notice no longer tells a Manchester caller
about "10% of London postcodes".

**Road Lden had a floor and no ceiling** (A-0812-U3). Its explicit mirror
`lden_from_row` — eleven lines above, same row of the same table — gained
`_RASTER_MAX_PLAUSIBLE_DB` on 2026-08-12; this one did not. The two GeoTIFF
nodata sentinels have **opposite signs** (London's region export `+3.4e38`, every
per-airport coverage `-3.4e38`), so a floor rejects one and publishes the other:
proven at HEAD, `road_lden_from_row({'roadLden': 3.4e38})` returned `3.4e+38`.
Dead `_lookup_road_lden` (62 lines, its own 2048-entry LRU, zero call sites since
`4e90cc0`) is deleted, along with the vestigial test patch that defeated a cache
nothing reached — a no-op that read as active coverage.

14 new tests, all proven red at HEAD. 512 pass, ruff clean. **Not yet deployed.**


Sky Score release history. API contract is stable (`/v1/*`); breaking changes deploy under `/v2/*`. Methodology versions are tracked separately in [`METHODOLOGY.md`](./METHODOLOGY.md#20-changelog).

The format is loosely based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### 2026-08-12 (latest) - Score sanity probes reach every city

**`check_score_sanity.py` had sixteen probes and all of them were London.**
CLAUDE.md calls it "the only stage that can catch a DATA defect" - the pytest
suites never reach DynamoDB and Playwright asserts the site against itself - and
it was blind to eleven of twelve cities. Now 27 probes, one per city.

- **They assert the RESOLVED CITY, not that a score came back.** A probe checking
  only for HTTP 200 would have passed throughout this morning's defect, because
  a London default returns a perfectly well-formed error.
- **They found a live false claim on the first run.** Manchester's
  `CITY_PROVENANCE` told API customers *"PARTIAL, 2 of 4 inputs measured ...
  Transport and healthcare are NOT sourced"*. True when written; false from
  2026-08-11, when transport landed in v3.6 and healthcare in v3.7. For two days
  `/v1/score` understated Manchester's provenance while `context.liveResolution`
  said `measured` in the same response. Corrected, and the sources list now
  credits NaPTAN and NHS ODS.
- **The first correction reddened the gate on a correct value**: the new string
  quoted the old wording to explain the change, and the check substring-matches
  on `PARTIAL`. The history moved to a comment. A customer-facing field should
  not carry its own changelog, and a string a gate greps must not quote the
  thing it greps for.

Provenance strings are hand-written per city with nothing deriving them from the
data they describe, so this class of staleness will recur; the code says so.

### 2026-08-12 - Stations move off the map and into the panel

**The transport map layer is deleted.** Its markers could not be clicked - the
borough path underneath takes the event - so it cluttered the thing that is
interactive while not being interactive itself, and it duplicated a signal
already in the liveability score. Toggle, flag, renderer, selector entry and the
`labelTransport` field on all eleven cities are gone.

- **The panel gains what the map lost, for every UK city.** The nearest-stations
  section is fed by `/transport`, which is TfL, so it had been showing
  **"No stations found within 1.5km" to ten of eleven cities**. That was never
  what TfL meant - it meant "TfL does not cover Manchester" - and the panel
  rendered a confident absence in its place, the third instance of that shape in
  one day. NaPTAN now backs it: four nearest rail, metro or tram stations,
  straight-line distance, source named.
- **Three stale references outlived the removal**, and the first was reported
  rather than found: the metric card still read `TOGGLE "TRANSPORT" ON MAP TO
  SEE STATIONS`, the layer selector still listed `.layer-transport`, and the
  map's accessible name still advertised the overlay - while naming three cities
  out of eleven, a separate audit finding now closed. When deleting a feature,
  grep for its NAME as well as its function.
- **A count-based test went red and was replaced with a set-based one.**
  `toHaveCount(7)` on the layer toggles told us a number changed; it could not
  say which layer vanished, and the fix it invited was to edit the number. It
  now asserts the exact set of layer names.

### 2026-08-12 - Stations for the map, and a ranking that says what it measures

**The map's transport layer was empty for nine of eleven cities**, and the
neighbourhood ranking read as a recommendation when it was largely a price sort.

- **1,771 stations across ten cities, from NaPTAN, for DISPLAY only.** The
  `<CITY>_STATIONS` arrays were empty everywhere outside London and NYC, so the
  transport layer drew nothing. They also fed a +/-0.4 liveability nudge, which
  is **removed rather than filled**: liveability has scored transport from the
  same NaPTAN register since v3.6 (share of a borough's postcodes within 800 m
  of a rail/metro/tram node, 0.25 of the component), so filling the arrays would
  have counted one measurement twice. London's list was also 18 hand-picked
  interchanges against a derived list of every station, so "filling the gap"
  would have made London incomparable while looking like consistency.
- **Two bugs found getting the stations right, both the same defect as the
  borough collision earlier the same day.** A bounding box is not containment:
  Leicester's and Nottingham's boxes overlap, and first-match-wins filed
  Attenborough, Beeston, Basford and Bingham - all Nottinghamshire - under
  Leicester, giving it 104 stations against Nottingham's 16. Point-in-polygon
  gives 19 and 69. And stripping a descriptor anywhere in a name edits the name:
  "Station Approach" became "Approach", and Manchester carried four Altrinchams
  because NaPTAN lists platform, entrance, interchange and Metrolink stop
  separately. Anchored to the end, Manchester goes 364 -> 246.
- **NYC's transport layer draws nothing, and did not before this either.**
  `NYC_STATIONS` has been `[]` since before today, under a comment describing
  "major subway/rail hubs" that were never populated. NaPTAN is a UK register
  and cannot fill it; an MTA source would be needed. Recorded rather than
  fixed, because an empty array under a comment promising data is exactly the
  shape that produced the -0.4 penalty.
- **The neighbourhood ranking now says "best value" where price leads it.**
  Measured over the rendered rows, rank-to-price correlation is 0.67 to 0.89 for
  every generated city against **-0.23 for London** and -0.06 for NYC - so nine
  of eleven lists are largely cheapest-first, which is why each puts Bradford
  City Centre, Middlesbrough Town Centre, Chopwell or Bootle at number one. The
  cause is structural: a generated city's "neighbourhood" is a postcode district
  with `crime: 0` (not published at that geography) and a liveability inherited
  from its borough, so districts differ mainly by price and aircraft quiet.
  Nothing is miscomputed - the LABEL over-claims, the same distinction as WA8
  publishing a Knowsley median under the name "Widnes". The threshold is
  measured at render time, not written per city, so a city that gains a
  differentiating input drops the disclosure by itself.

### 2026-08-12 - Postcode scoring reaches every city, not just London

**`/v1/score?postcode=M1+1AE` answered "Borough not currently supported in
london."** - naming a city the caller never mentioned. B15, LS1, S1, BS1 and NG1
did the same, while CLAUDE.md, ROADMAP and METHODOLOGY all recorded
postcode-level scoring as un-gated since 2026-08-10.

- **The un-gating was real; it just could not be reached.** `?city=manchester`
  with that same postcode scored 7.7 throughout. `city` defaults to `'london'`
  and nothing derived it from the resolved LAD, so the capability required the
  caller to already know the answer - which no documented caller does.
- **Every piece was correct.** The un-gating commit, `LAD_TO_BOROUGH` and the
  postcode table were all right; CLAUDE.md even records verifying M1 1AE's row
  by hand. Nothing joined them.
- **Three parts, because one was not enough**: derive the city from `_ladCode`;
  fall back to a borough-NAME index, because the postcodes.io tier carries no LAD
  code and a code-only fix would leave the fallback answering london; and absorb
  the ONS/postcodes.io qualifier inversion (`City of Bristol` vs
  `Bristol, City of`) in both the derivation and `normalise_borough`, or Bristol
  and Nottingham resolve the right city and 404 one step later.
- **12 of 12 cities verified live.** An explicit `city=` still wins.
- **A passing test asserted the defect.**
  `test_resolve_query_404_unchanged_for_non_london` was correct when written and
  never revisited when the gate lifted, so it spent two days reporting the bug as
  expected behaviour. `PostcodeCityDerivationTests` replaces it and asserts the
  derived city rather than that a score came back.

Also in this release, both found while fixing the above:

- **The accessibility gate scanned one desktop viewport and the landing state
  only.** It now scans a phone viewport as well, fails on four structural
  moderate rules that could not previously fail it at any size, and scans the
  post-selection state where `updateSidebar()` injects ~400 lines. It immediately
  caught a keyboard-inaccessible scrollable `<pre>` on `/api/` and a contrast
  failure on `.noise-indicator`. The contrast fix is systemic:
  `--orange-text` / `--yellow-text` / `--green-text` clear 4.5:1 on the metric
  card's darker background as well as the sidebar, which `--yellow` and `--green`
  did not.
- **`build_aircraft_bands.py --check` died for all eleven cities** with
  "substring not found" after a `git restore` flipped a file from LF to CRLF. It
  matches on a literal `"
}
"`, so a checkout artefact took a blocking gate
  from green to a traceback with no data change at all. `_slurp` now normalises.

### 2026-08-12 - The DEFRA raster tier reaches eight more cities

**`impact` was the last score input still an estimate outside London.** DEFRA
publishes a measured Lden coverage per airport; twelve were on disk, and seven
are now loaded, covering 7,339 postcodes across Birmingham, Bristol, East
Midlands, Leeds Bradford, Liverpool, Manchester and Newcastle.

- **The scope was measured, not assumed.** `scripts/probe_aircraft_raster_coverage.py`
  samples every raster at all 2.7M NSPL centroids without touching DynamoDB.
  Heathrow's and London City's coverages are EXCLUDED because London's region
  export covers London better - 35,352 postcodes against their 17,330, so
  loading them would replace good coverage with less of it. Gatwick's, Luton's
  and Stansted's are EXCLUDED because all 3,704 of their readings land outside
  `LAD_TO_BOROUGH` - Surrey, Beds, Essex - where `/v1/score` cannot resolve a
  city at all.
- **Coverage is thin by nature: 0.6% to 3.9% of each city.** These are contour
  strips, not city rectangles; Heathrow's is 41 km by 10.4 km. The other ~97% of
  each city still answers from flight-path geometry, as it always has.
- **What it corrects: mean 2.224 score points, signed -2.104** - the geometry
  estimate reads these postcodes LOUDER than DEFRA measured. London already
  received a correction of the same size (2.070) from its own raster, so the
  product had been ranking London postcodes measured one way against eight
  cities' measured another. That inconsistency is the argument, not accuracy.
- **Caveat carried in every doc that quotes those numbers:** Round 4 maps 2021,
  which DEFRA flags as atypical traffic. Some share of the -2.1 is a real
  COVID-year reduction rather than estimator error.
- **A plausibility guard that described itself as a range was a floor.** The two
  nodata sentinels have opposite signs - London's export declares +3.4e38, every
  per-airport coverage -3.4e38 - so the floor caught one and let the other
  through to score 0.0, maximally loud, off a cell holding no measurement.
  `_RASTER_MAX_PLAUSIBLE_DB = 120.0` added and proven to fire both ways.
- `scripts/load_aircraft_rasters.sh` chains the work: it waits for the
  air-quality loader (same table, same write path), loads the seven, and gates
  the frontend deploy on all seven succeeding. Load-then-deploy is deliberate -
  loading flips `/v1/score` while the site keeps its status-quo geometry, where
  deploying first would flip the surface users actually look at onto readings
  the API cannot yet reproduce.

### 2026-08-12 - Districts that were mostly somewhere else

**A postcode district is now published only if it is majority inside the city
publishing it.** Transactions are bucketed by the Land Registry `district`
field, which is a LOCAL AUTHORITY, but an entry is published as a POSTCODE
DISTRICT, which is Royal Mail's - and those two geographies do not nest.
Nothing had ever asked how much of a district we actually held.

- **WA8 was the case that exposed it.** 4% of its 1,591 live postcodes are in
  Knowsley; 1,500 are in Halton, which Sky Score does not cover at all. So it
  published a Knowsley median of GBP345k resting on 32 sales - **Merseyside's
  fourth priciest entry** - under the label "Widnes" (the post town of the 94%
  we do not price), at a centroid averaged over the whole district and therefore
  plotted in the middle of Widnes, in Halton. Every step was arithmetically
  correct; the join was wrong.
- **34 of 501 districts were under 75% contained, 8 under 20%.** 18 are now
  dropped at a 50% floor, 503 -> 485, each drop printed with its share. Same
  spirit as the existing minimum-30-sales rule: drop rather than estimate.
- **`lat/lon` and `postcodes` are computed over the covered part only**, so a
  marker sits in the part the price describes. This moved 43 retained markers,
  Darlington (DL2, 64% contained) by 4.4 km.
- **A district belongs to exactly one city.** WN4 and WN5 straddle the
  Wigan/St Helens line and were each published TWICE at identical coordinates -
  WN5 as "Pemberton & Orrell" at GBP165k in Greater Manchester *and* "Billinge"
  at GBP235k in Merseyside. Both prices were real; they were different slices of
  one district.
- The label is the part no arithmetic can repair: the covered slice of WA8 has
  no name of its own, and "Widnes" is the only name the district has. That is
  why the floor drops rather than relabels.

### 2026-08-12 - Area names, corroborated against a published source

**273 of 503 neighbourhood labels were a repeated post town; now 5 are.**
Birmingham appeared 35 times in one ranked list, Liverpool 29, Leeds 16,
Sheffield 15, Bristol 16 - because only Greater Manchester had entries in
`NAME_OVERRIDES_BY_CITY`. Nothing shipped was false, the outward code being
printed beside every label, but thirty-five "Birmingham" rows tell a user
nothing.

- **285 curated names across all nine city-regions**, and every one is checked.
  `build_city_neighbourhoods.py --check-names` asserts each label against that
  district's own **House of Commons Library MSOA name** (v2.1, OGL v3.0). The
  evidence is checked in at `data/district-msoa-names.json` so the gate runs in
  preflight with neither the 806 MB NSPL nor a network. Blocking, and proven red
  on both a transplanted name and an unknown city key.
- **Deriving the names was tried first and rejected on measurement.** A postcode
  district spans 4-13 MSOAs, so the modal MSOA name carries only 15-33% of it
  and names a sub-area: BS8 came out `Clifton East`, SK5 came out `Brinnington`
  when the district is Reddish, and a shared-token variant gave `Five` for B16
  (from *Five Ways*), `Quays` for M50 and `Mossley` for **both** L17 and L18 -
  recreating the duplicate it was meant to fix. Manchester's 26 hand-written
  names were the answer key. The MSOA data is a poor author and a good verifier.
- **Six labels were wrong, four of them shipped for months.**
  `Chorlton-on-Medlock` (M13 is Ardwick and Victoria Park), `Chorlton-cum-Hardy`,
  `Ancoats & Northern Quarter`, `The Heatons`, plus `West Derby` and
  `Kelham Island`. No published source places any of them in those districts.
- **Two ways this nearly shipped green.** Four of the eight dicts were keyed
  `west_midlands` / `south_yorkshire` when the builder's keys are `westmidlands`
  / `southyorkshire`: they corroborated perfectly and reached nothing, leaving
  163 of 285 names dead under an all-green check. And a `--city` run wrote its
  own 59 districts over the 501-district evidence file, reddening 239 good
  names. Both are now guarded.
- The 5 remaining duplicates are Bath x2 and Darlington x3, left as post towns
  because no single area name is widely recognised for any of them.

### 2026-08-11 - Leicester and Teesside on the consumer site

**The site and the API now carry the same eleven cities, 91 boroughs.** No
scoring change: this is the site half of two city-regions `/v1/score` has
answered for since earlier the same day.

- **Neither was ever held back by data.** Teesside's five unitaries are their own
  education authority so all five measure 4 of 4 liveability inputs; Leicester's
  districts hold 3 of 4 (Progress 8 covers 1 of 8, education being an upper-tier
  county function). Both clear the two-input floor comfortably.
- **The one-way-door gate now exists.** `tests/borough-score-parity.mjs` serves
  the repo, drives the real page and compares the score it **renders** against
  the Lambda's `calc_score` for all 91 boroughs of all 11 cities. Input parity
  passed throughout the Manchester incident because both holders held the data
  and the site never loaded it — only reading the rendered number can see that.
  Proven red at −3.8 on a one-sided band edit; blocking in preflight.
- **Nottingham's entry is corrected rather than moved.** It was recorded as "1 of
  4 inputs" and could not leave; healthcare (v3.7) made that stale, and its outer
  districts now hold two. It stays back on judgement — `live` of 2.6 on two
  inputs is thinner than the site should claim — not on impossibility. Cardiff
  genuinely cannot leave: Progress 8 is an England measure.

**Three pre-existing defects surfaced while wiring it up.**

- **The flood and air-quality legends said "NO DATA" over real data.**
  `legendFlood` and `legendAq` label the *first swatch* of each legend — the High
  and Poor bands — and all seven UK cities still carried `'NO DATA'` there while
  the map painted measured EA and DEFRA readings underneath. The layer-coverage
  work had already warned that a hardcoded availability string "is wrong in the
  other direction the moment data arrives"; it arrived on 2026-08-11 and these
  did not move with it.
- **Five legend explainers still described the pre-v3.8 ladder**, telling users
  "the ladder is calibrated on Heathrow, which is far larger, so these bands
  reach further than the airport really does" — false since the previous
  release. Each now names its own airport's measured footprint ratio.
- **The city strip ran off the viewport at 901px.** Its bound and edge fade lived
  only in the `<=900px` block, so an eleven-chip row sized to content just above
  the breakpoint: `Greater Manchester` at 806..906px in a 901px window, clipped
  by the map container with nothing scrollable around it. The phone fix is now
  the base rule at every width. Caught by `tests/responsive.mjs`.

**Two hardcoded enumerations became derived.** The neighbourhood builder now
reads the `<CITY>-NEIGHBOURHOODS` markers it writes between — it had reported
"448 neighbourhoods across 7 cities", a confident success that silently skipped
both new cities. `tests/locator-verify.mjs` derives its marker counts from
`CITY_DATA` labels; they were hardcoded at 10/8 under a comment noting the
number had already gone stale once. Deriving them from `LOCATOR_TO_CITY` was
rejected — that would read the expectation out of the table under test.

**New: `scripts/build_city_frontend_block.py`** generates a city's frontend
constants from the Lambda, so the `coords`→`coordinates` rename and the
`(lat, lon)`→`[lon, lat]` swap cannot be got wrong by hand again. Both have
caused production defects.

### 2026-08-11 (later) - Methodology v3.8: the aircraft ladder is weighted by airport

**Scores move for 31 boroughs across 11 city-regions, every one of them upward,
by between +0.30 and +1.60. No London or New York borough moves at all.** This
entry is the notice record for that change.

- **The defect.** The per-borough aircraft `impact` band came from a distance
  ladder calibrated on Heathrow and then applied, unweighted, to every other
  airport. Distance from an airport was measured correctly; the ladder simply
  asserted that every airport was Heathrow-sized. So **Stockton-on-Tees was
  published `severe` - the same band as Hounslow - on the strength of Teesside
  International, which handles 173,006 passengers a year against Heathrow's
  83.9 million.** That drove a borough-wide quiet of 0.0 and an overall score of
  2.6. Liverpool, Leeds, Birmingham, Newcastle and Cardiff carried smaller
  versions of the same penalty.
- **Rejected: scaling by passenger numbers.** It was the obvious fix and it was
  wrong twice over. It stopped discriminating exactly where these cities are -
  Birmingham, Bristol, Newcastle, Liverpool, Leeds Bradford and East Midlands
  all collapsed onto one value - and it measures demand rather than emission.
  **East Midlands has the second-largest noise footprint of the twelve airports
  measured, on 3.2 million passengers, because it is a freight hub flying at
  night; Gatwick is less than half that on 40.9 million.**
- **Shipped: scaling by the published contour.** Each airport's ladder is scaled
  by the area above 55 dB Lden in its own DEFRA Round 4 surface, expressed as an
  equivalent radius against Heathrow's. Heathrow is 1.000 by construction, which
  is why London cannot move. Measured on the day, not recalled.
- **A near-field floor, because the first version overshot.** Scaling every rung
  moved 29 boroughs and moved all 29 *down*, putting **Vale of Glamorgan on
  `low`** - the band for a borough with no airport within 50 km - when Cardiff
  Airport sits inside it. Liverpool and Leeds did the same. A borough holding
  any part of a published 55 dB contour now cannot fall below `moderate`, with
  distance measured to the borough polygon rather than its centroid.
- **Cardiff and Teesside are honest about being unmapped.** DEFRA does not map
  either airport, so their ladders are floored at the smallest published
  footprint rather than scaled by a measurement, and their provenance now says
  so instead of claiming a DEFRA figure that does not exist.
- **Greater Manchester's bands were hand-assigned and are now derived.** It was
  city #3, added before the generator existed, and was the only site city whose
  aircraft input no script could reproduce. Four of its ten boroughs moved.
- **`impact` was the last score input with no gate.** `build_aircraft_bands.py`
  gained `--check` and `--write`, both covering the site and the Lambda, and
  `--check` is now blocking in preflight. It was proven red on the real defect
  (89 disagreements) before being wired in.

**The same defect lived in a second, higher-precedence code path, and fixing
only the first would have made things worse.**

- **The postcode tier had its own unscaled ramp.** Borough bands are the
  *fallback*; a postcode query resolves through `calc_postcode_quiet`, which
  runs its own Heathrow-calibrated ladder (`<3 km +5, <6 km +4 …` plus a +2
  major-airport bonus). Scaling only the borough band left the two tiers
  **contradicting each other by up to 4.0 points** - Stockton-on-Tees would have
  read `moderate` as a borough while every postcode inside it scored 1.0, worse
  than `high`.
- **All four ramps now read Heathrow-equivalent kilometres**, each distance
  divided by its own airport's footprint scale, including per-corridor: an
  approach into London City is no longer worth the same overhead as one into
  Heathrow. No floor is applied here, and unlike the borough case none is
  needed - a borough is one centroid, but a postcode carries a real distance, so
  a point 500 m from the Teesside runway is still 2.6 effective km and still
  scores the maximum.
- **Validated against DEFRA, not argued for.** `data/aircraft-quiet-london.json`
  holds raster-measured quiet for **35,352 London postcodes**, so the better
  model is simply the one that reproduces the measurement. Mean absolute error
  falls from **3.230 to 1.879**; **14,730 postcodes move closer to DEFRA and 20
  move further**. Both models still read noisier than DEFRA measured (signed
  error −3.217 → −1.742), so the correction moves toward the measurement while
  staying on the pessimistic side.
- **London does move at postcode level**, by design and by that evidence: 65% of
  sampled postcodes, mean +1.75 quiet. Heathrow is unscaled, so the movement is
  around Gatwick, Stansted, Luton and especially **London City, whose footprint
  is 2.7 km² against Heathrow's 75.6**. Within-city discrimination was checked
  before shipping - London keeps all 11 distinct quiet values over its full
  0.0-10.0 range, and no city collapsed to a single value.
- **Fixed while in there: the site's major-airport bonus could never fire
  outside London and New York.** Both client-side ramps hardcoded `JFK` for New
  York and `LHR` for everything else, so in all **seven single-airport cities**
  the site scored 2 noise points quieter than `/v1/score` for every postcode
  within 15 km of that city's own airport. Now registry-driven on both sides.
- **Two new guards, both proven red then green.**
  `test_airport_noise_scale_matches_the_site` and
  `test_major_airport_registry_matches_the_site` compare `index.html` against
  the Lambda, because the site computes quiet client-side and a value on one
  side only is invisible to every other test - the unit suites read only the
  Lambda and Playwright reads only the site.

### 2026-08-11 (late) - Leicester and Teesside on /v1/score

- **Two new city-regions, 13 boroughs, API-only for now** exactly as Cardiff and
  Nottingham were. Leicester is the city plus all seven Leicestershire
  districts; Teesside is the five Tees Valley unitaries.
- **Both score on all four liveability inputs.** Teesside's unitaries each
  publish Progress 8; Leicestershire's districts do not, education being an
  upper-tier county function, but transport and healthcare carry them over the
  floor - a two-tier district was unscoreable before v3.6/v3.7.
- **Cohorts sized on evidence.** The obvious Leicester grouping (city plus three
  contiguous boroughs) spans only 230k-281k, and min-max over a narrow cohort
  manufactures spread it has not measured. All eight span 230k-346k.
- **Bournemouth was NOT added, and the number is the reason.** BCP and Dorset
  are the only two authorities in that region, at 315,473 and 326,381 - a 3.5%
  difference that min-max over two items would render as a 10-point
  affordability spread, and affordability is 31% of the balanced persona.
- **Provenance is now COMPUTED rather than declared.** Eight cities carried
  'Schools, transport and healthcare: not sourced' and 'UNAVAILABLE, 1 of 4
  inputs measured' - written beside the data rather than read from it, and made
  false by v3.6 and v3.7 hours earlier. Bristol now reports 4 of 4 and Cardiff
  3 of 4 without anyone remembering to update a string.
- **Fixed: CORRIDOR_STEP_KM was 2.0** while every shipped corridor measures
  0.85-1.00 km. Corridor distance is measured to the nearest waypoint, so a
  coarser polyline reads as further away and therefore QUIETER; any city added
  with it would have been systematically and invisibly quieter than the nine
  already live.


### 2026-08-11 (late night) - Methodology v3.7: the last liveability input

- **`healthcare` is now derived for all 81 boroughs** from the NHS Organisation
  Data Service register (10,173 active GP practices and branch surgeries), as
  the share of a borough's postcodes within 500 m of one. It existed for London
  and New York only.
- **78 of 86 boroughs now score on ALL FOUR liveability inputs, up from 38.**
  The remainder are Cardiff (no Progress 8 in Wales) and Nottingham's outer
  districts, where education is an upper-tier county function.
- **The radius was chosen by measurement.** At 1 km, 68 of 81 boroughs came out
  `excellent` and none `moderate` - true about GP density, useless as a score
  input. 500 m has the widest measured spread (24.0-91.5 against 42.8-100.0 at
  800 m) and is the standard walkable-neighbourhood distance.
- **Scores moved: 54 of 86 boroughs by more than 0.05**, mean 0.22, max 0.60 -
  gentler than v3.6 because healthcare carries 0.10 of the weight to
  transport's 0.25. This entry is the notice record.
- **Two accuracy traps, both hit before the data was written.** The ODS role for
  a GP practice is `RO76`; `RO177` is PRESCRIBING COST CENTRE and also covers
  hospices, care homes, courts and prisons. And a GP practice's PRIMARY role is
  RO177, so `PrimaryRoleId=RO76` returns zero organisations - a well-formed
  query that answers 200 and is silently empty. `Roles=RO76` is correct, and the
  role codes are now asserted against the live list before every fetch.
- The fetcher also refuses a partial register: fewer surgeries would produce
  better-looking distance scores, so under-fetching flatters the data in the
  direction nobody would question. It compares against `X-Total-Count`.


### 2026-08-11 (night) - Methodology v3.6: transport is measured everywhere

- **`transport` is now derived for all 81 boroughs** from NaPTAN, the DfT
  national access node register, as the share of a borough's postcodes within
  800 m of a rail, metro or tram node. It existed for London and New York only;
  the other cities scored liveability on two inputs of four.
- **Rail, metro and tram only, not bus.** 416,539 of NaPTAN's 435,298 nodes are
  bus stops, and including them puts essentially every urban postcode within
  800 m of one. **It is not PTAL** and is not described as such - PTAL is an
  all-modes London-only calculation that cannot be reproduced elsewhere.
- **SCORES MOVED. 52 of 86 boroughs changed liveability by more than 0.05**,
  mean 0.64, maximum 1.50 (Enfield, curated `moderate` against a measured 76.2%
  within 800 m). London mostly rose and the other cities mostly fell, because
  the derived measure says London's rail access genuinely is better. This entry
  is the notice record, as it was for v3.5.
- **Cardiff became scoreable for the first time.** Its four boroughs held only
  `crimeRate`, one input, below the two-input floor; with transport they reach
  two and now publish a liveability score. Still API-only for other reasons.
- Written into BOTH holders by `build_borough_bands.py --write --write-lambda`,
  with `tests/test_borough_data_parity.py` failing the build on drift.
- **A near-miss worth recording:** the first version of the Lambda writer
  searched the whole file for `'Hillingdon': {` and found `LONDON_PREVIOUS_PT`
  at line 183 rather than `LONDON_BOROUGHS` at line 782, silently writing a
  scoring field into the previous-vintage price table that `?compare=previous`
  reads. Caught by inspecting the diff against a backup rather than by any test.
  The writer now scopes its search to the city's own dict.


### 2026-08-11 (late) - Area search for every city, and it had never worked for Greater Manchester

- **448 neighbourhoods across seven UK city-regions**, up from Greater
  Manchester's 85. `scripts/build_manchester_neighbourhoods.py` is now
  `build_city_neighbourhoods.py` and takes `--city` / all: West Midlands 94,
  West Yorkshire 83, Merseyside 59, South Yorkshire 46, Tyne and Wear 43,
  Bristol 38. One Price Paid pass and one NSPL pass cover every city, and the
  borough list is imported from the score Lambda rather than retyped.
- **Area search had never reached a generated city.** `triggerSearch` strips a
  trailing bracket to parse the saved-item format "Name (Postcode)", and every
  generated city keys on the postcode district - "Altrincham (WA14)" - so
  typing the full key became "Altrincham" and matched nothing, while typing
  "Altrincham" matched nothing either. Greater Manchester's 85 entries were
  unreachable by search from the day they shipped, with autocomplete offering
  them the whole time because it matches on startsWith. Both forms now resolve,
  and an explicit "Bolton (BL2)" beats the borough of the same name.
- **Fixed: every search in South Yorkshire threw.** `airportDists[0].dist` with
  no airport - Doncaster Sheffield closed to commercial flights in 2022 - took
  down area AND postcode search for the whole city. The score Lambda met the
  identical case as min() over an empty sequence and 500'd on every South
  Yorkshire postcode when scoring was un-gated; this was its twin on the front
  end, and it was found by searching rather than by reading.
- Nearest airport now reads "None in this area" rather than being absent, and
  the noise summary says so in words.

### 2026-08-11 (night, latest) - Flood risk gets a source, and London moves

- **Flood risk is now derived from the Environment Agency** for all 73 UK
  boroughs, closing the last of the three fill layers. It was curated for London
  and New York and absent everywhere else.
- **Banded on the share of a borough's addresses at Medium or High risk** - the
  1%-annual-chance line, which is also what defines Flood Zone 3 in planning.
  Sefton 31.4%, Doncaster 24.4% and Kingston upon Thames 20.0% are the highest;
  60 of 77 boroughs band `low`.
- **This moved 18 of London's 33 boroughs, almost all for one reason.** RoFRS
  measures risk AFTER existing defences, so Tower Hamlets, Southwark,
  Westminster, Hammersmith and Fulham, Lambeth and Kensington and Chelsea fall
  to `low` behind the Thames Barrier and the tidal walls, while Kingston upon
  Thames rises to `high` because it sits upstream of the Barrier. The curated
  values had described the floodplain; this describes the likelihood of being
  flooded. **The detail panel now says so in as many words**, because "low" for
  a riverside borough is surprising without it.
- **How it is fetched is unusual, and every dead end is recorded.** The dataset
  publishes no WCS and no WFS, and its postcode-level product is retired, so
  `scripts/fetch_ea_flood_risk.py` renders the WMS and decodes the classes.
  `format_options=antialias:none` is load-bearing - without it a tile carries
  16,289 blended colours instead of 5 - and the colour-to-band mapping was
  verified against the service's own `risk_band` attribute by point-in-polygon
  containment, not by reading the legend. An unrecognised colour fails the fetch
  rather than silently reclassifying, and `--verify` re-runs the check.
- New York keeps its curated FEMA-derived bands and Cardiff is skipped: both
  coverages are England's.

### 2026-08-11 (evening) - The map layers were inventing data; now they measure it

- **Fixed: three map layers were painting a value nobody had measured.** Road
  noise, flood risk and air quality each ended their lookup with a fallback, and
  `borough-extra.json` carried those fields for London and New York only. So
  every borough of the other seven UK cities was painted one confident colour -
  "moderate" road noise, "low" flood risk, "moderate" air quality - in the same
  purple, blue and amber those words mean where a reading exists. The legend
  title above already said "(NO DATA)". The label said no data, the map drew a
  value, and the map is louder.
- **Road noise and air quality are now DERIVED for every city**, from DEFRA
  Strategic Noise Mapping Round 4 and the DEFRA background pollution maps, by
  `scripts/build_borough_bands.py`. 711 fields written across 73 boroughs.
  Sampling is at NSPL postcode centroids rather than over borough area, because
  an area figure is dominated by parks and farmland and reports the quiet of
  places nobody lives.
- **The data was one bounding box away the whole time.**
  `scripts/fetch_defra_road_noise.py` already pointed at a coverage id ending
  `England_Round_4_All`; the only London-specific thing in it was a hardcoded
  bbox. It now derives the bbox from each city's boundary file. Measured before
  generalising: 79-98% of cells over each city centre carry a reading.
- **London's values were replaced too.** Its road-noise bands were a hand-written
  literal with no script behind them - the same editorial shape as the Ofsted
  bands Progress 8 replaced - and several were assigned by airport proximity
  rather than roads. Hillingdon moves from "high" to "low" on the road layer for
  that reason. No score changes: flood and air quality are `plannedComponents`,
  and road noise reaches the score through the per-postcode path, not these bands.
- **Bands are anchored on WHO guidelines, never on percentiles.** Road noise is
  the share of a borough's addresses at or above WHO 53 dB Lden (high >= 2/3,
  moderate >= 1/2); air quality is the worse of NO2 and PM2.5 against the WHO
  2021 annual means. A first attempt banded on the borough median and put 30 of
  London's 33 boroughs in one band with "low" never occurring - true, and a
  useless map. Recorded in the script so it is not retried.
- **A borough with no reading is no longer painted at all**, the legend's
  "(NO DATA)" suffix is measured from the render rather than declared per city,
  and the detail panel no longer prints the literal word "UNDEFINED" for
  boroughs missing a field. Flood remains curated for London and New York and
  genuinely absent elsewhere - there is no Environment Agency integration yet.
- **Stopped fetching London's aircraft raster for cities it does not cover.**
  Every non-New-York city loaded `aircraft-noise-london-lden.png` and positioned
  it at London's bbox, which lands roughly 2,000px off the side of a Merseyside
  canvas: a 1.4 MB download on every city switch to render nothing.
- **New gate: `tests/layer-honesty.mjs`**, in preflight. A layer must paint
  exactly the boroughs that hold a reading. Fails in both directions - over-
  painting is an invented default, under-painting is a borough whose data the
  map cannot find. Proven red by reintroducing the fallback.

### 2026-08-11 - Six of the nine cities were unusable, and the phone could not reach them

- **Fixed: six of nine cities threw on selection.** West Midlands, West
  Yorkshire, South Yorkshire, Merseyside, Tyne and Wear and Bristol raised
  `Cannot read properties of undefined (reading 'center')` the moment they were
  chosen, so the map title changed and the geography did not. The projection's
  `center` and `scale` lived in a **second city registry** holding three cities
  while `CITY_DATA` held nine. Live since the six regions shipped on 2026-08-10.
- **Fixed: a second throw hidden behind the first.** The new cities' flight
  corridors were ported from the score Lambda, which names that key `coords`,
  while the frontend renderer reads `.coordinates` - so no corridors drew. It
  was only reachable once the first fault was cleared. South Yorkshire was the
  one new city unaffected, because it has no airports.
- **Resolved by removal, not by syncing two holders.** `center` and `scale` are
  now `CITY_DATA` fields and the second registry is deleted, which puts them
  under the key-parity assertion that already guards every other city field.
  `scripts/fit_city_projection.py` derives a new city's pair from its boundary
  file instead of having someone choose numbers by eye.
- **Fixed: the city switcher was unreachable on phones.** Nine cities made the
  chip row 453px wide against a 375px viewport, and it was absolutely positioned
  with no bound, so the map container simply clipped it: **three of eight UK
  cities could not be tapped at 320px**, two at 375 and 390. It is now a
  horizontal scroll strip with a measured edge fade, scroll-snap, and the active
  chip scrolled into view.
- **Country tabs met the WCAG 2.5.8 target minimum.** 14x24 and 22x24 became
  26x24 and 34x24 on touch, with the row's offset and gap absorbing the padding
  so nothing moves.
- **Three gates that could not see any of this were strengthened.** The
  responsive audit had always built a list of clipped elements and only printed
  it when the page itself scrolled sideways, so it read "ok" at all ten
  viewports throughout; it now fails on a control past the edge with no
  scrollable ancestor, and runs against source as well as against the live site.
  `tests/city-switch.mjs` is new and clicks every chip - nothing in the suite
  ever had. The local smoke stage now enumerates the registry rather than naming
  three cities while the app carried nine.

### 2026-08-10 (evening) - Six regions reach the website, and postcode scoring leaves London

- **The consumer site goes from 3 cities to 9.** West Midlands, West Yorkshire,
  South Yorkshire, Merseyside, Tyne and Wear and Bristol. Verified as an OUTPUT
  comparison before opening the one-way door: all 30 boroughs score identically
  on the site and in the Lambda. Input parity would not have been enough - the
  Manchester incident had matching inputs on both sides and still diverged.
- **Boundaries load through one registry-driven path.** The loader was
  `if london / else if manchester / else NYC`, whose own comment described the
  bug it had caused; six more branches would have entrenched it.
- **Postcode-level scoring now works for every city.** The gate was
  `if city != 'london': return 400`, and it needed **no reload** to remove: NSPL
  already stores the LAD code for all 2.7M rows, only the borough NAME was
  London-only. Verified against the live table before changing anything.
- **Corridors resampled to a common 1 km interval**, which had to precede
  un-gating: corridor distance is measured to the nearest waypoint, so a coarse
  polyline reads as further away and therefore quieter. Measuring first
  corrected a claim this repo made in three places - **London was 3.34 km
  median, not "~1 km"** - so the disparity was ~20%, not 4x. London's own change
  was measured: median 0 m, p90 390 m closer, max 2.7 km.
- **Two defects the un-gate exposed, both previously unreachable.** South
  Yorkshire has no airports, so `min()` raised on an empty sequence and every
  one of its postcodes would have 500'd. And the new resolver strings were
  static, claiming the NSPL table even when it had not answered - caught
  immediately by the test that flips `_LOCAL_POSTCODE_SERVED`.
- **Progress 8 landed for 31 boroughs across seven regions**, DfE KS4 2022/23
  Revised, 0 differing including the 42 values already present. That is what
  lifted these cities over the two-input liveability floor and made the site
  rollout possible.
- Cardiff and Nottingham stay API-only and cannot follow on current data.


### 2026-08-10 (latest) - Eight more UK city-regions on the API, and the DEFRA blocker turns out not to exist

- **`/v1/score` goes from 3 cities to 11.** West Midlands, West Yorkshire,
  South Yorkshire, Merseyside, Tyne and Wear, Bristol, Cardiff and Nottingham.
  **API only**, declared in `BACKEND_ONLY_CITIES` rather than discovered.
- **Every field is script-derived and verified against the publishing body**,
  and each check can go red: prices and trends against HM Land Registry HPI
  2026-05 (now a blocking preflight stage covering all cities, derived from the
  Lambda rather than a hardcoded pair), crime against ONS Table C4 (0 differ in
  every region), Progress 8 against DfE KS4 2022/23 **Revised** (0 differ,
  including the 42 values that were already here).
- **New loaders**: `build_hpi_prices.py`, `build_city_boroughs.py`,
  `build_aircraft_bands.py`, `build_progress8.py`, `build_locator.py`. Between
  them the data half of adding a city is now a command rather than research.
- **DEFRA Round 4 covers every one of these cities, and always did.**
  GetCapabilities on the WCS this repo already named advertises 16 airports with
  an Lden surface. `CITY_PROVENANCE` had been telling API consumers the raster
  "has not been run for" the city - false for nine cities, live in production,
  and corrected. We have not sampled it; the gap is in our pipeline, not in the
  regulator's coverage.
- **Aircraft bands are an ESTIMATE and say so.** Derived from each airport's
  runway geometry (OurAirports, verified against Manchester's existing data),
  calibrated on the only part of London that is genuinely distance-driven, and
  deliberately PESSIMISTIC because erring quiet is the one direction a noise
  product cannot be wrong in.
- **New York gets its own map.** The locator inset was hidden for NYC by a
  `country !== 'United Kingdom'` test; it is now a registry field, and
  `data/usa-locator.json` is generated rather than hand-authored.
- **Scoring is registry-driven and lazy.** `recalcAllScores()` and
  `hydrateBoroughExtra()` no longer name any city, so adding one needs no change
  in either. Also fixed: `showAutocomplete()` offered LONDON boroughs in
  Greater Manchester.
- **Two new blocking preflight stages**: WCAG over the source tree
  (`tests/a11y-source.mjs`) and `prices == HM Land Registry`. Both were
  red-proofed before being wired in.


### 2026-08-10 (latest) - London's growth input now comes from the source it always claimed

- **London's 33 `trend` values corrected to HM Land Registry HPI, 2026-05.**
  They matched **no HPI month at all** - the closest was 4 of 33, which is
  noise - while the same test identifies the *price* source unambiguously at
  33 of 33. Greater Manchester's ten already matched 2026-05 exactly. Two
  cities carried one provenance sentence from two different sources, and
  `CITY_PROVENANCE` has been telling `/v1/score` consumers that London's growth
  is *"HM Land Registry House Price Index (HPI), annualised price trend"*
  throughout. It is now true.
- **What moves**: 18 of 33 boroughs shift by 0.5 or more growth points, mean
  absolute change 0.84, mostly downward - the held trends were optimistic
  against HPI. Largest are Hackney 7.8 to 5.2, Southwark 8.8 to 6.5, Greenwich
  7.3 to 5.2. **Composite scores move for the `investor` persona only**, since
  METHODOLOGY section 5.1 weights `growth` for that persona alone.
- **Note for `?compare=previous`**: the previous-vintage table is unchanged, so
  a comparison spanning this release mixes a source correction in with real
  market movement. It is a one-off at this boundary.
- **New: `scripts/build_hpi_prices.py`**, so both fields are re-derivable rather
  than hand-entered. Keyed on **ONS area codes, not names** - name matching has
  failed here five times and each failure read as missing data rather than a
  spelling difference (`Brentwood` matching the borough key `Brent`;
  `ST. HELENS`; `THE VALE OF GLAMORGAN`; `CITY OF NOTTINGHAM`; `Westminster`,
  which HPI calls `City of Westminster`). The same authority is `ST. HELENS` in
  Price Paid and `St Helens` in HPI.
- **New blocking gate `prices == HM Land Registry`**, covering both holders.
  `avgPrice` and `trend` exist in `index.html` and in the score Lambda and
  **nothing enforced that they agree** - `test_borough_data_parity.py` compares
  the liveability inputs only. `--write` refuses to touch either file unless
  every borough resolves, because a half-applied correction is exactly the
  site/API divergence this repo has shipped three times.
- Covers all eleven cities and 81 authorities, so the eight Core Cities regions
  still to come inherit one source at one vintage.

### 2026-08-09 (night) - Country tier and locator inset, recovered from the spike branch

- **The city switcher is two tiers**: country tabs (underlined text, not chips,
  so the rows read as a hierarchy) above city chips showing only that country's
  cities. **The last city visited per country is remembered**, so UK to USA to
  UK returns you to Manchester rather than resetting to London.
- **Country is where the DATA breaks, not just the UI**: DEFRA versus no
  published US survey, Open Government Licence versus not, DfE Progress 8
  versus no equivalent, Land Registry versus curated New York prices. A flat
  row also put New York between two UK cities and would have tacked it onto a
  run of nine as Core Cities land.
- **Locator inset**: an England & Wales silhouette showing where the current
  city sits and which others exist. Three marker states separating by value
  rather than size - **solid dark is live, light disc with a dark rim is
  planned, orange ring is where you are** - captioned `ENGLAND & WALES / 2 OF
  10 CORE CITIES`. Clipped to England and Wales because Scotland and Northern
  Ireland sit in different data regimes, and at inset scale an empty Scotland
  and a broken one render identically.
- **Both tiers are generated from `CITY_DATA`**, so a Core City is a registry
  entry rather than markup, and the locator's ten markers already name the
  full roadmap.
- **This was recovered, not invented.** It was built on
  `worktree-core-cities-spike-2026-07-31` (commits `e892789`, `d83fbde`,
  `1dc2d2e`, `e227cc6`, `7d29ae9`, `12437a1`) and never reached master. An
  earlier search for it this session looked only at `index.html` on the current
  branch and wrongly concluded no prior version existed; the flat
  grouped-by-country row built on that conclusion is replaced by this.
- `data/uk-locator.json` is checked in and **has no generator** - it is an
  artefact, which is precisely why it must live in git rather than on one
  machine. It is deliberately **NOT in `sw.js` SHELL_ASSETS**: `cache.addAll()`
  is atomic and this is a decoration with a graceful fallback, so precaching it
  would let a missing decoration stop the service worker installing for every
  city. It does have a `make data-deploy` line, because a 404 removes the inset
  with only a `console.warn`.
- **Fixed the same bug in both ported harnesses**: their static server wrote the
  200 header before `readFile` could throw, so a missing file killed the run
  with `ERR_HTTP_HEADERS_SENT` rather than reporting. Found by red-proofing
  `locator-verify` - it exited 1, but for entirely the wrong reason, which is a
  green check's evil twin. Both now report `markers=0 land=0` cleanly.
- Both harnesses added to preflight (**18 blocking stages**).
- **The gate caught this before it shipped.** `local smoke (3 cities)` went red:
  it clicked `.city-btn[data-city="nyc"]` directly, and that chip does not exist
  while the UK tab is active, so it waited 30s for an element that was gone. The
  spike branch had flagged exactly this ("all three harnesses had to learn the
  new tier"), and master's smoke test post-dates that branch so it never got the
  memo. It now selects country then chip via a `selectCity()` helper - which the
  Manchester leg needs too, since that one crosses back from USA to UK.

### 2026-08-09 (night, later) - GM neighbourhoods, sourced rather than authored

- **85 Greater Manchester neighbourhoods in the ranking**, across all ten
  boroughs, built by `scripts/build_manchester_neighbourhoods.py` from
  **43,512 real HM Land Registry transactions** (2025). Previously
  `MANCHESTER_AREA_MAP` and `MANCHESTER_NEIGHBOURHOOD_DETAIL` were both `{}`,
  so "Show neighbourhoods" on Manchester rendered an empty table.
- **Nothing in it is authored.** London's and NYC's tables carry a curated
  median price and a hand-assigned `crime` modifier on a -2..+1 scale. Writing
  85 more of those would repeat the Ofsted-bands defect: numbers that no
  published threshold reproduces. Here `price` is the **median of real sales**
  per postcode district, coordinates are the **mean of live ONS NSPL
  postcodes**, and `borough` comes off the transactions themselves.
- **`crime` is 0 everywhere and says so.** There is no sub-borough crime source
  for Greater Manchester - ONS Table C4 is Community Safety Partnership level,
  which here is the borough. A per-neighbourhood modifier would have been
  invented. The panel states this rather than printing a silent zero.
- **A "neighbourhood" here is a POSTCODE DISTRICT** and is labelled as one, so
  it cannot borrow the precision of London's named areas. Districts under **30
  sales are dropped, not estimated** - M90 (Manchester Airport, 3 sales), M17
  (Trafford Park), M2 (city-centre commercial) among them - and every drop is
  printed by the build.
- **Labels are curated where the name is a checkable fact and only there.**
  Royal Mail's `locality` field is blank for 44 districts, which would have
  rendered "Manchester" 17 times; 26 got a postal-district name (M20 =
  Didsbury & Withington). A label is not a measurement, it enters no score, and
  the outward code stays visible beside it. The 15 with no widely recognised
  name keep their post town.
- **`neighbourhoodNote` added to all three cities**, forced by the registry
  key-parity test - which is the point. Adding a sourced table for one city
  while leaving the others undescribed would let the coarser ones borrow its
  credibility, so London and NYC now say their figures are indicative and
  their crime value is a relative modifier.
- **Fixed a latent fail-open in search**: the area branch tested
  `currentCity === 'nyc'` to decide whether an `areaMap` entry was an object,
  so a third city with object entries would have handed a whole object to
  `lookupPostcode` and queried postcodes.io for `[object Object]`. It now
  branches on the value's type.
- Land Registry's API cannot serve this: `propertyAddress.postcode=M20` returns
  **HTTP 200 with an empty list**, indistinguishable from "no sales", which is
  the same graceful-failure shape that let `/sold-prices` return nothing for
  its entire existence. The bulk CSV is used instead.

### 2026-08-09 (night) - Greater Manchester on the consumer site

**DEPLOYED 2026-08-09 night**, backend first then frontend, and verified at
each step. **Supersedes the API-only note in the entry below**: the site now
offers three cities.

- Verification: `/v1/regions` returns three cities; Trafford scores **4.1** on
  `/v1/score`; all 12 `SHELL_ASSETS` return 200 so the service worker installs;
  16 of 16 surfaces hash-match the source. **All ten GM boroughs verified
  identical between the deployed site and the deployed API** (3.6 Manchester to
  8.5 Wigan) - done by hand, because `tests/site-api-parity.mjs` probes by
  postcode and GM is borough-only, so the one gate that compares OUTPUT cannot
  see this city.
- City of London moved **6.7 to 6.6** as predicted from the working tree before
  the deploy, Camden unchanged. §7's notice threshold is a score moving more
  than **0.5**, so at 0.1 this is not a §7 event and no customer notice is due.

- **Greater Manchester is on the map**, and site and API agree on **all 48
  boroughs** across the three cities - verified by loading the working-tree
  page and diffing every borough against the working-tree Lambda, not by
  looking at the map.
- **Looking at the map was the point.** The first cut rendered ten correct
  outlines, the right airport and both approach corridors, and disagreed with
  `/v1/score` on **every single borough by up to 1.5 points** - Trafford read
  2.8 against 4.1. Nothing errored and nothing looked wrong. Two causes:
  `data/borough-extra.json` had no `manchester` entry, so the site could not
  see Progress 8 or crime, `live` fell below its floor of two and the
  composite rescaled onto the other three components; and
  `hydrateBoroughExtra()` assigned `london` and `nyc` and nothing else, so
  even once the data existed the site scored from an empty object.
  `recalcAllScores()` had the same two-city shape.
- **The parity guard could not have caught either**, which is why it was fixed
  first: both holders *had* the data, and the site never loaded it into the
  object it scores from. `BACKEND_ONLY_CITIES` is declared rather than
  inferred, so "someone shipped a city and forgot its data" stays
  distinguishable from "backend-only on purpose", and it fails in **both**
  directions - a declared city that *gains* site data also fails, so it starts
  being compared instead of staying permanently exempt. It is now
  `frozenset()`.
- **Map chrome comes from the registry.** `applyCityChrome()` replaces two
  `if (city === 'nyc') ... else ...` blocks holding ~20 DOM assignments, and
  runs at init where nothing ran before - first paint used whatever the markup
  said, so London's subtitle gained its "LONDON" prefix only after you visited
  another city and came back. That surfaced a defect **live on production and
  unrelated to Manchester**: the aircraft explainer had no id and nothing
  swapped it, so New York rendered a paragraph about DEFRA, LHR, LCY and LGW
  underneath a "BTS AIRCRAFT NOISE (dB DNL)" heading.
- **Manchester's legend does not say DEFRA.** It says ESTIMATED AIRCRAFT
  NOISE, and the explainer states the bands come from runway geometry and are
  not sampled from the DEFRA maps covering London. A regulator's name there
  would contradict, on the one surface a consumer actually reads, the
  provenance `/v1/score` publishes for the same city. Road noise, flood and
  air quality read **"NO DATA"** rather than borrowing London's labels for
  layers with nothing behind them; area search, stations and neighbourhood
  detail are declared empty, so those layers render blank instead of throwing.
- **The city would have shipped broken despite every local gate passing.**
  `data/*` is gitignored with files un-ignored one at a time, so the
  boundaries file sat on disk, the map rendered, and it was never in git - a
  fresh clone or a deploy would have served "Greater Manchester borough
  outlines could not be loaded". Added to `.gitignore`, to `SHELL_ASSETS` and
  to `make data-deploy`; `cache.addAll()` is atomic, so a file listed in the
  worker but missing at the origin stops the service worker installing **at
  all**, taking offline support for all three cities with it.
- `sw.js` **v1.0.17**, required twice over by that file's own rule
  (`index.html` and `data/borough-extra.json` both changed). Logged that
  v1.0.16 has no entry - bumped without one, which is what the log exists to
  prevent.

### 2026-08-09 (evening) - Greater Manchester, and the checks that let it in

**DEPLOYED** the same night, with the frontend entry above - not when this
entry was written. Note the gap: this said "needs a SAM deploy" and was
correct, while `ROADMAP.md` and the memory index simultaneously said Greater
Manchester was "LIVE ON THE API". Production answered
`{"error": "Unsupported city: manchester"}` for hours afterwards.

- **Greater Manchester is a third city on `/v1/score` and `/v1/regions`**, ten
  metropolitan boroughs. **API-only**: the consumer site still offers two
  cities, because `cityOf()` throws on a city missing any registry field and
  the frontend needs boundaries, area maps, stations and neighbourhood detail
  that GM does not have. A half-added city on the map is worse than none.
- **Unblocked by the redistribution, not by new data.** These figures have sat
  on a spike branch since 2 August. Manchester has schools and crime but no
  transport or healthcare, and while absent inputs defaulted to 5.0 a partial
  city scored WORSE than an empty one. The ten boroughs now span 4.3-7.2;
  against the placeholder formula they would span 4.5-6.4. Removing the
  placeholders widens the spread by 53%, and Trafford gains most (+0.8)
  because the strongest borough was dragged down hardest by two invented
  inputs.
- **Every figure re-verified rather than taken on the porting commit's word**,
  which mattered: that commit's own header comment said "schools NOT SOURCED"
  above ten Progress 8 values. Crime: **all ten exact** against ONS Table C4.
  Progress 8: verified sideways, since all 32 London p8 values are identical
  between that commit and master, so the same DfE extraction produced both.
- **`scripts/refresh_crime_from_ons.py` now takes `--city manchester`**, so
  that verification is repeatable rather than a one-off claim. Greater
  Manchester publishes **eleven** Community Safety Partnership rows in Table
  C4: the ten boroughs plus `Manchester Airport`, which is its own
  partnership and is excluded explicitly.
- **The checker loads the Lambda from source text, not importlib.** Proving it
  can go red means editing `app.py` and restoring it, and importlib validates
  `__pycache__` on recorded source size and mtime - a same-length edit
  restored within the same second matches both, so it ran bytecode compiled
  from code that no longer existed and reported drift against a value the file
  did not contain. Any inject-and-restore proof against an imported module has
  this hazard.
- **`liveResolution` no longer says "defaulted to 5.0"**, which had been true
  that morning and false that afternoon. It is a served string, so a stale one
  is a public claim about how a number was reached. The partial/unavailable
  boundary also moved: one measured input now reads `unavailable`, because the
  component is omitted below the floor of two.
- **Manchester's affordability provenance states it is NOT comparable across
  cities.** A first draft claimed the opposite from "same vintage as London",
  conflating source with scaling: min-max is cohort-relative, so Trafford at
  £393k scores 0.0 exactly as London's priciest borough does at several times
  that.
- **Three tests broke and none wanted a blanket update.** One hardcoded
  `len(vals) == 32` directly beneath a comment explaining it iterates `CITIES`
  so it survives new cities; one hardcoded which borough may move under
  redistribution, where the invariant is that no *complete* borough may; one
  compared two single-input cases the new floor collapses to the same answer.

### 2026-08-09 (later) - liveability stops filling gaps with a penalty

**DEPLOYED**: nothing. Both the Lambda and `index.html` are changed in source
and need a backend deploy plus a `web-deploy`. **`index.html` also still carries
the healthcare-heading fix from earlier today**, so the two ship together.

- **An absent liveability input is now redistributed, not defaulted to 5.0.**
  Its weight is spread across the sub-scores that exist, in proportion, so the
  remaining weights sum to 1.0 and their relative emphasis is unchanged.
  Below two of the four inputs `live` is not published at all and the component
  weight is redistributed across quiet/afford/growth by the same rule.
- **Why it mattered: 5.0 was not neutral.** London's computed liveability spans
  5.5-8.4, so the placeholder sat below every real borough. A place with no data
  scored worse than the worst place with data, and filling in one of four fields
  could push a place lower. That is what forced Greater Manchester to be "all
  four fields or none" - **that constraint is now lifted**, and GM can be
  sourced one field at a time.
- **This is a correction, not a reweighting.** 37 of 38 boroughs are
  bit-identical and a test locks it. The one that moves is **City of London,
  5.5 -> 5.2**, because 35% of its published liveability was a number about
  nothing: it has no Progress 8, having effectively no state secondary
  provision. That absence is correct and the borough stays scoreable - which is
  why the rule is redistribution and never refusal. It moved DOWN: the
  placeholder had been flattering it against a high crime rate.
- **Ported to `index.html` in the same commit.** The site scores client-side
  from its own copy, and three site/API divergences have come from one side
  changing alone. `site == /v1/score` could not have caught this one - it
  compares deployed against deployed, so a source change on both sides at once
  is invisible to it. Verified instead by loading the working-tree page and
  diffing all 38 boroughs against the working-tree Lambda: zero divergences.
- **Three call sites in `index.html` wrote `?? 5`**, reinstating the placeholder
  downstream of its removal - including `pcScore`, which the favourites Lambda
  persists to DynamoDB. All now route through one `combineWeighted()`. The two
  display rows render "no data" rather than painting a bar at an unmeasured
  value.
- **`CITY_DATA` gained `country`**, mirroring the Lambda, because the schools
  rule is jurisdictional: an English borough's input is Progress 8 while New
  York's curated tier is its input. Testing `city === 'nyc'` would have been the
  trap the 8 Aug registry removed, and getting it wrong drops New York's schools
  input silently rather than failing.
- **Three of five recorded Core Cities blockers were already closed** and were
  re-audited this session because the note was stale: `hasHistory`
  (`app.py:241`), `/v1/regions` iterating `CITIES` (`:3855`) and
  `validate_borough_vocabulary(CITIES)` at import (`:1264`). Only the Greater
  Manchester DEFRA raster remains.
- **Corrected "5.5-8.8"** in two docstrings. The real pre-change range was
  5.5-8.4; the wrong figure had been carried for months and quoted in
  `AUDIT_REPORT_2026-08-03.md`.
- **Branches:** master fast-forwarded; `london-corrections-2026-08-02`,
  `site-trust-fixes-2026-07-23`, `wave-13.8.1-fastlane-verified` and the merged
  `core-cities-2026-08-08` deleted after verifying each held nothing master
  lacked. `worktree-core-cities-spike-2026-07-31` kept - it is the only home of
  `data/manchester-boroughs.json`, `data/uk-locator.json` and four test files.

### 2026-08-09 - the loaders were dying, not slow, and air quality is finally served

**DEPLOYED**: nothing. The loaders write straight to DynamoDB and the score
Lambda reads it live, so postcodes gain their values as the run reaches them.
The `index.html` fix below is in source and **needs a `web-deploy`**.

- **`/v1/environment` returned its first NO2 and PM2.5 figures.** A Bromley
  coordinate now reads `no2AnnualMeanUgm3` 18.3 against a WHO guideline of 10,
  and `pm25AnnualMeanUgm3` 8.5 against 5. The endpoint has advertised those
  fields since 6 Aug and had never once populated them.
- **The air-quality loader had been DYING mid-run, twice, and the cause was
  configuration rather than data.** Windows entered sleep at 21:28:12 on 8 Aug;
  the checkpoint last moved at 21:27. Sleep does not kill the process - the
  system resumed six seconds later - it kills the in-flight HTTPS connections,
  and `list(ex.map(_put, batch))` re-raises the first worker exception with no
  `try` anywhere beneath it. One broken socket ended a 26-hour run at 28%.
  Neither death left a log; the cause came out of the Windows event log.
- **The fix already existed one file over.** `load_nspl.py` builds its client
  with adaptive retry and is the only loader here that has ever run to
  completion (5.8h, 2.7M rows); both DEFRA loaders used a bare client. Policy is
  now shared in `scripts/ddb_write.py` rather than pasted, because the part worth
  getting right is `FATAL_CODES` and two copies drift into one loader waiting out
  an error the other raises on.
- **The wait is bounded at 30 minutes on purpose.** Unbounded waiting swaps this
  failure for the worse one `load_nspl.py` already hit: an IAM denial spinning
  silently forever, making no progress and saying nothing. Verified by pointing
  the loader at a table it cannot write - it raised `AccessDeniedException` in
  3.1s, not 1800. Stalled postcodes are recorded **by name** to a failures file,
  never as a count, because a tally cannot be re-run.
- **Both loaders stopped over-reporting `written`.** Each added `len(batch)`
  whether or not the batch landed, so 25 items with 3 stalls claimed 25 - the
  same absent-read-as-present error one layer up from the data.
- **13 tests, both failure directions proven red.** Emptying `FATAL_CODES` fails
  6; making transient faults re-raise fails 3. **The first version of the test
  could not fail**: it parametrised over the constant it guards, so emptying that
  constant printed `7 passed, 1 skipped` and exit 0 - the test was deleted rather
  than failed. The codes are now written out in the test, because an expectation
  that reads from the code it checks cannot disagree with it.
- **Coverage lands alphabetically and central London is last.** The first `SW`
  row sits at ~85% of a full NSPL pass and the first `W` at ~93%, so outer London
  lights up early while the West End stays blank. This is the same shape as the
  road figure published as 99.2% while `W`, `WC` and `WD` held nothing. Air
  quality figures must not be read as complete from an outer-London spot check.
- **Fixed: the healthcare panel heading rendered as literal
  "DOCTORS &amp; CLINICS".** Reported from the live site. `renderGroup` escapes
  its own title and was handed a pre-escaped entity, so it encoded a second time,
  in both the heading and the "Search NHS ... services" fallback. The entity was
  correct when the string went straight into `innerHTML`; `escapeHtml()` was
  added later - rightly, since `/nhs` proxies OpenStreetMap names - and the old
  entity silently became a defect. The extension was unaffected: `panel.js`
  builds nodes with `textContent`, which needs no entity.
- **The raster loader stopped recommending `describe-table`'s `ItemCount`** for
  verifying a load. That figure refreshes roughly every six hours, so it reads 0
  through most of a run and a load that wrote nothing looks exactly like one that
  worked. It now prints a `get-item` on a known postcode.

### 2026-08-08 - both DEFRA loaders found dead, and the charts learned to say less

**DEPLOYED**: nothing. Extension is local-only and the loaders write straight to
DynamoDB, which the score Lambda reads live.

- **Both DEFRA loaders had been dead for a day and `load_status.sh` reported
  both as RUNNING.** Road stopped 6 Aug at 92%, air quality 7 Aug at 4%; the
  script branched on whether the checkpoint FILE EXISTED, and the loaders delete
  it only on a clean full finish, so every interrupted run leaves one behind
  forever. It also printed `rate 25.27it/s, elapsed 3:19:34` scraped from a log
  nothing had written to in 38 hours - a tqdm frame carries no timestamp, so a
  rate from a dead run is indistinguishable from a live one. Liveness now comes
  from the checkpoint's mtime, with thresholds derived from the measured write
  cadence (~15 rows/s over 1,000-row checkpoints means a HEALTHY loader is
  silent for ~65s, so anything under two minutes would have flagged the running
  loader as dead). The raw age prints on every line whatever the verdict says.
- **CORRECTION: "road 99.2%" below was the SOURCE GRID too, not what was
  served.** The 2026-08-07 correction caught the air figure and did not ask
  where the number beside it came from. The road pass had died at `UB6 9TJ`, so
  everything from there on - **`W`, `WC` and `WD`, the entire West End** - had
  never been served a road reading. `W1D 3QU` held no `roadLdenDb` at all until
  the pass was resumed and finished today; it now reads 56. Two coverage
  percentages written in one sentence, both describing the source rather than
  the table, and only one of them was checked.
- **Road load COMPLETE.** Air quality resumed and running; it writes in
  postcode-alphabetical order and had only reached `BA14` (Bath), so **no London
  postcode had an air-quality figure** a day after the coverage claim was
  corrected. Measured at 27 rows/s, ~26h to finish. Watch what a loader has
  REACHED, not the percentage: 4% of an alphabetical pass over the whole UK is
  0% of the city that matters.
- **EPC bands now render as a chart**, seven discrete columns with the MEES
  threshold (band E, the lowest a property may legally be let at) marked.
  Deliberately **not** a `scaleBar`: `cert.rating` looks like a plottable SAP
  score but is synthesised from `BAND_MIDPOINT` in the Lambda, because MHCLG's
  search API dropped the numeric rating - every band C in the country returns
  exactly 75. Plotting it on a continuous axis would assert a precision that no
  longer exists anywhere in the pipeline.
- **Sold prices render as a range with the asking price marked.** The asking
  price is now READ from the listing page and **still never transmitted** - the
  comparison happens in the tab, against a payload already fetched on a rounded
  coordinate. `extract.js`'s "never the price" header was corrected rather than
  quietly weakened, because that sentence is what the store listing and
  `privacy.html` both rest on. Returned **only on a positive `RES_BUY`/`BUY`
  signal**: on a letting Rightmove's `price` is a monthly figure, so £2,400 pcm
  would plot at the far left of a range of completed sales and read as the
  bargain of the century. No verdict anywhere - no colour, no "% above average"
  - because Land Registry lags completion and is unadjusted for size, condition
  or lease.
- **Panel collapses to its header**, and the EPC certificates and sold
  transactions fold into `<details>` under their charts. **Gotcha: `display:
  flex` on a `<summary>` removes the `::marker` box in Chrome**, so the
  `list-style: revert` that had been sitting on `.c33-note-sum` could never have
  worked - "About these readings" had been rendering with no disclosure
  affordance at all. Both kinds now draw their own triangle.
- **Typical rent, on letting listings.** ONS Price Index of Private Rents,
  average monthly rent for the borough the listing sits in, split by bedroom
  count — `Brent, 2 bed · £1,932 pcm · Borough average, June 2026 · ONS`.
  Built by `scripts/build_london_rents.py` from the 18 MB ONS workbook down to a
  275 KB bundle. **Deliberately NOT a chart**: Sold nearby earns a range because
  every dot is a real transaction on that postcode, and there is no rental
  equivalent below local-authority level, so the same visual grammar would claim
  a comparable the data cannot support. An e2e assertion exists purely to fail
  if a chart appears there. Borough resolves by point-in-polygon from the
  coordinate against outlines generated into the *same file* as the rents so
  they cannot drift; bedroom count comes through the page model's index
  indirection (`{"bedrooms":228}` → `flat[228] === 2`). **Bundled and served by
  the service worker**, not `web_accessible_resources` — which would expose it
  to every host page — so a whole data source landed with **no Lambda change and
  no deploy**. Renders nothing outside the 33 boroughs and for the City of
  London, which ONS does not publish, rather than borrowing a neighbour's figure.
  Corroborated independently: our June figure for Kensington and Chelsea is
  £3,596 against ONS's published May headline of £3,591.
- **The extension shows a different panel for lettings.** The `channel`
  (`RES_BUY` / `RES_LET`) already had to be read to stop a monthly rent being
  plotted against completed sales; it now decides what renders. On a letting
  **Sold nearby is removed** — Price Paid records sales, so on a rental it is a
  column of six-figure sums beside a property nobody is selling, and an empty
  section would still assert the question was worth asking. **EPC leads
  instead**, with a MEES line: for a buyer the band is context, for a tenant it
  is two live facts the listing page omits — band F or G generally cannot be let
  on a new tenancy, and the band is a heating bill paid on fabric only the
  landlord can change. Every sentence is about the **postcode's** certificates,
  because the extension never reads the listing address and so cannot tie one to
  this property; an e2e assertion exists purely to fail if that wording appears.
  A **null** channel keeps the sale layout, the conservative direction.
  **Rental comparables are deliberately absent**: there is no open,
  postcode-level UK rental dataset, and drawing a borough median in the
  sold-price chart's grammar would be the failure `decidePresentation()` already
  warns about.
- **Constant fields are elided from the sold list.** Land Registry keys on PAON,
  so a block of flats returns every sale at the same address and often the same
  type; six rows of `4 COLLINGHAM ROAD · flat-maisonette` read as one property
  sold six times. Anything identical across the list is stated once above it.

### 2026-08-07 - log retention actually bound, the company named as controller, and a gate that could be starved

**DEPLOYED**: `privacy.html`, `terms.html`, `index.html`,
`score-demo/index.html`. **AWS changed**: `FlightMapDeployPolicy` widened, 7 log
groups deleted, 30-day retention set on 7, new `SkyScoreCiTier` plan and key.

- **Log retention is 30 days, verified from the API rather than the console.**
  The 26 July attempt was reported done and found unchanged, so verification is
  a fresh `describe-log-groups` read. One deleted group held **raw email
  addresses from 26 Jun to 23 Jul**; deletion removes them, where retention
  would have preserved them for the window.
  - **The count was 14 groups, not the 13 recorded for weeks.** Restoring `chat`
    on 6 Aug added an eighth function and orphaned its predecessor, leaving
    **two `ChatFunction` groups** differing only in CloudFormation suffix. The
    runbook said to delete "ChatFunction" by name, which would have taken out
    the live one.
  - **The retention gate had been exempting that live chat Lambda.** Its orphan
    list was hand-maintained and named `ChatFunction`, so the fragment matched
    both groups and the only Lambda receiving free-text user input was
    downgraded to a warning and never compared against `privacy.html`. The
    active set now derives from `template.yaml`.
  - **`privacy.html` stated the retention claim twice.** Correcting §2d left the
    sub-processor table reading "indefinitely", and the check parsed §2d alone,
    so it passed a self-contradictory document. A contradiction guard was added
    and proven red against that exact bug.
  - **Residual, stated not hidden:** Lambda recreates a deleted group with no
    retention, so signup returns at *Never Expire* on the next signup. Durable
    fix written up in `DRAFT_security_retention_passage.md` §5, not applied:
    CloudFormation *creates* log groups, so declaring one of the seven that
    exist fails the whole stack update.
- **CUBITT33 LTD (13651304) is now the named operator and data controller** on
  `privacy.html`, `terms.html`, `SUBPROCESSORS.md` and `LIA.md`, from the
  Companies House record. Called a three-line change in three places; it was
  four. **The footer copyright still names a person deliberately** -
  controllership follows who decides purposes and means, copyright follows
  authorship, which does not move until the IP deed signs. **The ICO
  registration is now due in the company's name.**
- **A blocking gate was sharing a quota with a public page.**
  `check_score_sanity.py` hard-coded the demo key embedded in
  `score-demo/index.html`; that key's 2,000/month allowance ran out and
  **preflight went red with nothing wrong in the tree**, with 25 days until it
  reset. Per-day usage showed our own testing spent it, not demo visitors. CI
  now has its own plan and key via `.env`; a missing key fails loudly rather
  than falling back.
- **Every pointer target now meets the WCAG 2.5.8 24px minimum.** Mobile was
  already clean; this was all desktop. Layer toggles and city buttons were 22px;
  footer links 12-14px, which needed the hover underline moved off
  `border-bottom` (it draws at the padding edge, 6px adrift of its text) and
  compensation in **two** `.site-footer` rules, the base one and a 901-1366px
  override. Text lands within 1px of its original position.
- **`score-demo` never styled its email field.** The CSS covered
  `input[type="text"]` and `select`, so the signup email input rendered as a
  browser default beside a styled name field, on the page that sells the API.
- **The extension's close button was 20x20**, the panel's only dismiss control.
- **`/aws-debug` works for the first time**, and deploys can finally self-verify
  their own CloudFront invalidation.
- **Gotcha recorded:** `backend/iam-policy.json` is sanitised - 8 ARNs carry an
  account-ID placeholder - and pasting it verbatim makes IAM reject the document
  with **"The policy failed legacy parsing"**, which says nothing about account
  IDs. The failed save is harmless; AWS validates before storing.

**Extension (same day, later):**

- **The panel was mostly prose, and now is not.** A real SW5 listing showed
  three measurements carrying a two-sentence coverage notice, a two-sentence
  DEFRA vintage paragraph and a guideline sub-line each; outside London, one
  measurement under two notices. Visible text on the same listing: **1,660 ->
  1,317 characters**, with the environment section itself losing about
  two-thirds while keeping every fact.
  - Explanatory prose collapses into one **"About these readings"** disclosure.
    What stays visible is the fact - "(estimated)" in the label, the value, the
    guideline - and what collapses is the justification.
  - The DEFRA vintage became a **`2021` tag on the two rows it applies to**,
    replacing a paragraph that visually qualified the air-quality rows too.
  - Unavailable sources went from a heading plus a sentence each to **one quiet
    line**. Four dead sources had cost eight lines.
- **Each reading now carries a scale bar against its WHO guideline.** The domain
  is 0 to twice the guideline, with the guideline at the midpoint. The obvious
  alternative - the observed range across London - is a number that would be
  **invented at the point of drawing it**, which METHODOLOGY 4.6 forbids and
  which this project has twice had to undo. So the bar answers "how does this
  compare to the guideline", not "how does this compare to London". Over/under
  is legible from which side of the tick the dot sits, so it does not rest on
  colour; the 0-10 aircraft estimate gets a neutral fill and no tick, because
  colouring it green would assert it is good against a threshold that does not
  exist.
- **A full interactive map was considered and rejected.** MV3 forbids remote
  code, so D3 plus the borough GeoJSON plus the aircraft dataset - about 800 KB
  - would ship inside the extension and load on every listing, to duplicate the
  map Rightmove already shows on the same page. The bar does the job the map was
  wanted for, in about 2 KB, and removes text rather than adding it.
- Two defects the screenshots caught that reading the code did not: the quiet
  readout rendered **"5 /10 quiet"**, and Rightmove repeats the town so the
  address read **"Collingham Road, London, London, SW5"**.
- The vintage tag needed a real space text node rather than CSS margin -
  `textContent` was "Aircraft noise2021", which is what a screen reader
  announces.

### 2026-08-06 (evening, cont.) - the raster quarantine is lifted, and /sold-prices had never worked

**DEPLOYED**: `ScoreFunction`, `NhsFunction`, `SoldPricesFunction`, new
`ChatFunction`, `index.html`, `data/aircraft-quiet-london.json`.

- **`RASTER_TIER_QUARANTINED` is now False.** Condition 3 - the site computing
  quiet from geometry with no access to the raster - is closed by
  `data/aircraft-quiet-london.json`, 35,352 measured postcodes at 461 KB,
  fetched alongside `borough-extra.json`. It ships the **computed quiet score,
  not decibels**, so neither side reimplements the 45-to-63 dB ramp;
  `methodologyVersion` is embedded and the page REFUSES a mismatched file.
  - **Not the option originally recommended.** "Serve the site's quiet from
    `/v1/score`" is API-key gated, so the site would embed a key and meter every
    visitor. The sparse coverage that caused the problem is what made the
    client-side option cheap.
  - A first build disagreed with the API by 0.1 on measured postcodes: the
    loader stores `f'{lden:.1f}'` so DynamoDB holds 58.2 while the raster
    samples 58.24. Found only by querying the live API after deploying.
- **`POST /v1/chat` restored as RETRIEVAL-ONLY.** Context comes from invoking
  `ScoreFunction` directly; `verify_answer()` discards any reply containing a
  number absent from the retrieved payload. **The control earned itself on the
  third live question** - asked for a 2030 price forecast, the model produced a
  number despite the prompt forbidding it.
- **`GET /v1/environment?lat=&lon=`** - unauthenticated, reverse-geocodes
  server-side so the extension can reach postcode-keyed data from a listing's
  coordinates. Returns measurements only: no weights, no persona, no composite.
- **Road noise + air quality now reported per postcode.** Road via a WCS fetch
  (`scripts/fetch_defra_road_noise.py`) that removes the browser-only download
  step from METHODOLOGY §7; air quality from DEFRA PCM background maps. Both
  **reported, not scored** - weighting them would change every score ever
  returned. Coverage: aircraft 9.0%, road 99.2%, air 100%. **Every one of these
  three figures describes the SOURCE GRID, not the table** - see the two
  corrections below, 7 Aug for air and 8 Aug for road.
  - **CORRECTION (2026-08-07): the air figure described the SOURCE GRID, not
    what was served.** `scripts/load_defra_air_quality.py` was written and the
    two DEFRA CSVs downloaded, but **the loader was never run**, so
    `no2Ugm3`/`pm25Ugm3` were absent from every row of
    `london-flight-map-noise-raster` and **`/v1/environment` had never returned
    an air-quality figure to anyone**. The Lambda code was correct throughout,
    which is why nothing failed: the endpoint omits a key when a measurement is
    missing - a deliberate design so an absent reading cannot be misread as a
    good one - and that makes "never loaded" indistinguishable from "not
    measured here", at HTTP 200. Same shape as the `/sold-prices` defect two
    entries down. Found on 2026-08-07 only because the extension gained a bar
    chart for those two rows and the rows never appeared. Load started
    2026-08-07 22:09.
- **`/sold-prices` HAD NEVER RETURNED A TRANSACTION.** `.replace(' ', '+')` then
  `quote()` sent Land Registry the literal string `WA2+8SN`. Every postcode
  returned `[]` with HTTP 200 - indistinguishable from a postcode with no sales.
  The consumer site's sold-prices panel has been silently empty for its whole
  existence. Two parsing bugs surfaced once data flowed: RFC-style dates sliced
  to `Thu, 17 Oc`, and `propertyType.prefLabel` rendering as `[object Object]`.
- **`/nhs` fixed twice.** First the Overpass budget and radius; then the real
  cause - Lambda egress uses AWS-managed **shared IPs**, so we compete for
  Overpass's per-IP budget with all of AWS. Greater London now ships inside the
  function: 3,224 POIs, 447 KB. Mirrors were rejected;
  `overpass.osm.ch` returns **200 with zero elements** for London queries.
- **DEFRA vintage stated beside the readings**, not only in a footer. The label
  said "Round 4 (2022)", which reads as 2022 data; it maps **2021**, a
  COVID-affected year, so readings err quiet. No correction factor is applied.
- **Responsive audit added** (`tests/responsive.mjs`, 10 viewports). No
  horizontal overflow anywhere. Found `#first-hint button` at 17x44 on mobile
  and 17x18 on desktop - raised to 44px height in a media query, never widened.
- **`extension/`**: Transport dropped (Rightmove already prints stations), EPC
  and sold prices added, WHO guidelines on every environmental row, official
  EPC band colours. **Blocking preflight stages: 12 -> 16.**

### 2026-08-06 (evening) - coverage notices, a retrieval-only chatbot, and /nhs fixed

**DEPLOYED**: `NhsFunction`, `ScoreFunction`, and a new `ChatFunction`.

- **`/nhs` was falling back to nhs.uk links on every request**, on both the
  site's healthcare panel and the extension. Not rate limiting - the same query
  from a second IP also returned 504. `[out:json][timeout:10]` is the budget we
  hand *Overpass*, and a 3 km radius returned 187 elements to display 3 per
  category. Now 1.5 km / `[timeout:25]` / 30s client. **Verified live**: The
  Medical Chambers Kensington at 159 m.
- **`context.coverage` added to `/v1/score`.** `quietResolution` always said HOW
  an answer was reached, but in machine terms - only an integrator would know
  `'postcode'` means "DEFRA never measured here". 89.5% of London falls outside
  the aircraft contours. Coverage now carries a plain-English notice per
  component; it appears on **every** response, since a field that shows up only
  on failure teaches readers to ignore its absence. Keyed so airQuality and
  roadNoise slot in unchanged.
- **`POST /v1/chat` restored as RETRIEVAL-ONLY**, not the free-form assistant
  deleted in `6bad8ce`. Context comes from invoking `ScoreFunction` directly, so
  an answer cannot drift from the API. `verify_answer()` checks every number in
  the reply against the retrieved payload and **discards** the answer if one
  came from nowhere. API-key gated.
  - **The control earned itself on the third live question.** Asked for a 2030
    price forecast, the model produced a number despite the prompt forbidding
    it; `verify_answer` caught it and the reply was replaced. **The prompt
    failed and the control held** - which is the entire argument for building it
    this way.
  - Composition worth noting: asked about noise, the chatbot volunteered the
    coverage notice added hours earlier, unprompted.
  - Cost ~£0.25 per 1,000 messages (Nova Lite, 400-token cap).

### 2026-08-06 (later the same day) - the browser extension works on real Rightmove, and the tests that said it did were circular

**`extension/` now works on live Rightmove listings.** It had 33 passing checks
while never once working on a real page, because every fixture was one Claude
wrote, encoding the assumption that a portal serialises coordinates as
`"latitude":51.47`.

- **Rightmove ships `window.__PAGE_MODEL = {"data":"[...]"}`** - a JSON *string*
  containing JSON (so keys arrive escaped as `\"latitude\"`) holding a
  **flattened** array where `{"latitude":160}` is an **index**, not a value.
  `flat[160] === 51.49423`. Two leading underscores. No pattern reachable by
  reasoning would have matched. `fromRightmovePageModel()` unpacks it and runs
  first in the cascade.
- **Timing was the other half, and would have defeated the unpacker too.**
  `run_at` was `document_idle`, which fires after `load`; the page model is
  transient and React hydration removes it. Observed directly - present on a
  fresh load, gone from the same tab minutes later. Now `document_end`.
  **When extraction finds nothing, suspect *when* you looked before *how* you
  parsed.**
- **`tests/fixtures/rightmove-real-sw5.html`** carries that script verbatim from
  a saved listing. It is the first fixture in the extension capable of
  contradicting its author; both suites now run against it.
- **The panel no longer blocks on the slowest upstream.** It did `Promise.all`
  over `/transport` and `/nhs`; Overpass can take 30s or hang, so the panel sat
  on "Loading..." with TfL's answer already in memory. One endpoint per message
  now. Measured: transport paints in **~880 ms**, cached view **~40 ms**.
- **Degraded paths tested in a browser**: a non-London property suppresses the
  transport section with a caveat rather than rendering "0 stations" (an absence
  of DATA is not an absence of TRANSPORT); an unlocatable page renders nothing
  at all, not an inert badge.
- Preflight gained **`extension extraction`** and **`extension e2e`**, taking
  blocking stages from 12 to **14**. `tests/fixtures/` is globally ignored by
  ESLint - captured third-party markup is evidence, not source.
- Known limit recorded: the "GP surgeries" bucket is OSM `amenity=doctors`,
  which tags private clinics identically to NHS practices. Relabel or filter
  before demoing.

### 2026-08-06 - privacy.html is true again, and the check guarding it now reads the page

**`privacy.html` §2d now carries Version B**: logs are "currently retained
indefinitely", with the 30-day policy described as intended rather than done.
The subprocessor table row was corrected to match, because leaving the two
disagreeing would have swapped one false statement for an internal
contradiction.

**This unblocks the deploy the 2026-08-05 entry held back.** That entry withheld
`privacy.html` because its source claimed 30-day retention while AWS reported
never-expire, so shipping it would have replaced one untruth with another. The
source is now accurate, and **the live page still reads "7 days", which is
false** - so `privacy.html` should be deployed. It is the only surface still
publishing the original claim.

- **`scripts/check_log_retention.sh` rewritten to do what its name says.** It
  has been called "log retention == privacy.html" since it was written and
  never opened `privacy.html`; it hardcoded `WANT_DAYS=30`. That made the
  console work the only route to green, so making the page *truthful* left the
  gate **red on a truthful tree**. `DRAFT_security_retention_passage.md` §2b had
  flagged exactly this. It now parses the claim out of §2d and asserts AWS
  matches whatever the page says - strictly stronger, because it still reds on
  "page says 30, AWS says None" **and** on the reverse, which the old version
  could not detect. Both directions proven red, plus the unparseable-claim case.
- **The 6 orphaned log groups now WARN rather than fail.** Under an
  "indefinite" claim they do not contradict the page, and deleting them needs
  `logs:DeleteLogGroup`, which `flightmap-dev` lacks - blocking there gated
  every commit in the repo on a console action nobody can take from the CLI.
  **The console work in §1 is still outstanding**, and the warning names the
  Signup group specifically: raw emails from 26 Jun - 23 Jul 2026, in a location
  §2b does not disclose.
- **Windows gotcha, found by a false red:** the AWS CLI emits CRLF here, so the
  retention field arrives as `None\r` and never string-equals `None`. Every
  group compared unequal against a value it visibly matched. The `tr -d '\r'`
  is load-bearing; the same bug on the name-matching side would have failed
  green rather than red.
- **`extension/` added** - an unlisted Rightmove demo using `/transport` and
  `/nhs`, the two endpoints that already take lat/lon and need no API key. Not
  for publication. `/v1/score`, `/epc` and `/sold-prices` are all
  postcode-keyed, so they need a lat/lon to postcode reverse lookup that does
  not exist yet; aircraft noise stays out while the DEFRA quarantine stands.
  The directory was outside the lint script's file list on arrival and is now
  inside it.
- **`ESLint` preflight stage relabelled** from "(index.html)" to "(8 targets)",
  stale since the 2026-08-03 config change. The command was always right; the
  label understated it, which is the same failure as a label that overstates.
- **iOS rebuild confirmed necessary and unblocked.** The shipped binary is
  commit `4af9bc5` (29 May); the native bundle fix is `3b31ca9` (3 Aug), and
  `git merge-base` confirms it is not an ancestor - so every App Store install
  still scores liveability without `borough-extra.json`. `3b31ca9` is already on
  `origin/master`, so the rebuild never depended on this commit gate. Building
  after this push carries both that fix and `d7c5af3`, the postcode
  double-rounding correction, in one review cycle.

### 2026-08-05 - a terms page finally exists, and the privacy policy was found to be publicly false

**DEPLOYED AND VERIFIED LIVE** the same day: `fonts/`, `terms.html` (now serving
at `/terms`, previously 403), `index.html`, `pricing`, `changes`, `api/`, both
`score-demo` pages, `prototype/` and `sw.js`. Verified from CloudFront:
`/terms` returns 200, `/fonts/inter.woff2` returns 200 as `font/woff2`, and the
live homepage carries **zero** references to `fonts.googleapis.com`.

**`privacy.html` was deliberately HELD BACK.** Its source now claims 30-day log
retention while AWS still reports never-expire, so deploying it would swap one
false statement for another. The live page therefore still reads "7 days", which
is equally untrue - the honest fix is the 15 minutes of console work in
`DRAFT_security_retention_passage.md` §1, after which it deploys truthfully. One
consequence to note: with the fonts change live, the live subprocessor table now
lists Google Fonts as a subprocessor that is no longer used. That is
over-disclosure, which is the harmless direction, and it clears when
`privacy.html` ships.

- **`privacy.html` §2d states three things that are not true**, found by
  checking AWS rather than reading the document. It says server logs are
  "retained for 7 days then automatically deleted"; **all 13 log groups are
  verified `retentionInDays: None`**, meaning never expire. It describes **API
  Gateway logs that do not exist** - there is no API Gateway log group in the
  account and no `AccessLogSetting` in `template.yaml`, so what actually exists
  is 13 Lambda *execution* log groups. And the subprocessor table calls them
  "anonymous request logs" when the Signup group held **raw email addresses**
  from 26 Jun to 23 Jul and **still holds 8,730 bytes today**. This is a UK GDPR
  Art 13(2)(a) transparency problem on top of an Art 5(1)(e) storage-limitation
  one, and it means `privacy.html` and `SECURITY.md` now **contradict each other
  in public** - SECURITY.md honestly describes the gap as open. **Not corrected
  **Corrected to 30 days, and the claim is now enforced rather than asserted**:
  `scripts/check_log_retention.sh` reads the live log groups and fails while
  they disagree with the document, wired into `/preflight` as a **blocking**
  check. It is **red right now, deliberately** - the retention policy is console
  work that `flightmap-dev` cannot perform (`logs:PutRetentionPolicy` is not
  granted, though `DescribeLogGroups` is, which is what makes this checkable).
  The repo is public, so a privacy claim ships on `git push` rather than on
  deploy, which is why the gate guards the commit. Two honest routes to green
  and no bypass flag: apply the policy, or revert §2d to the interim wording in
  `DRAFT_security_retention_passage.md` §2b. **The old "7 days" claim was never
  true at any point in the project's life**, and it survived because nothing
  compared the document to the infrastructure.
- **`terms.html` added** - the first liability page Sky Score has ever had. A
  repo-wide search for `no warranty`, `as is`, `not liable`, `not advice` and
  `terms of use` returned **zero hits** outside documents discussing the gap.
  What had been assumed to be the disclaimer was `METHODOLOGY.md` §18, a
  *regulatory-scope* note that says nothing about accuracy and lives in a GitHub
  file rather than on any page a user reads. Covers informational-not-advice, no
  accuracy warranty, acceptable use, ODbL/TfL attribution pass-through, and
  liability capped at fees paid, with the mandatory UCTA 1977 s.2(1) carve-out
  and CRA 2015 statutory-rights preservation. **Drafted for a solicitor to
  review rather than to replace one**: UCTA s.2(2) and CRA s.62 make an
  over-broad exclusion *void rather than weak*, so a bad one is worse than none.
  Linked from both `index.html` footers and `privacy.html`, and added to the
  em-dash gate, html-validate, the a11y scan and the deploy-drift list.
- **`LIA.md` added.** Narrower than expected: `privacy.html` relies primarily on
  Art 6(1)(b) for key issuance, so the assessment covers only the 6(1)(f)
  processing (one-key-per-email, rate limiting, abuse investigation). Its §6
  records that **the balancing test is conditional until log retention is
  actually bounded**, rather than asserting a conclusion the infrastructure does
  not support.
- **Google Fonts removed from all nine deployed pages.** Every page load was
  transferring the visitor's IP address to Google in the US;
  `SUBPROCESSORS.md` row 12 had already recorded this as an open compliance item
  citing *LG München I, 3 O 17493/20* and naming self-hosting as the remedy.
  Fonts are now vendored by `scripts/vendor_fonts.py` into `fonts/`, and both
  Google hosts are out of every CSP and out of `sw.js` `SWR_ORIGINS`.
  **Google's CSS hides that these are variable fonts** - it emits one
  `@font-face` per weight, all pointing at the same file, so a naive fetch wrote
  **four byte-identical copies of Geist**. Deduplicated by checksum: 371,488
  bytes across 11 files became **141,188 across 4**. The declared weight *range*
  is load-bearing and fails silently, since a variable font declared `400 600`
  renders a 300-weight request clamped at 400 with no warning; `index.html` uses
  JetBrains Mono 300-700, wider than the range first vendored.
- **`tests/fonts-selfhosted.mjs` added and proven able to fail** (exits 1 on a
  removed woff2). It serves the repo over a local static server, so it validates
  **source before a deploy**. Uses `document.fonts.load()` rather than
  `check()`: fonts are fetched lazily, so `check()` only sees what painted above
  the fold and reported Geist Mono missing on `score-demo/index.html`, where it
  is declared on four selectors inside a results panel that is empty until a
  query runs.
- **`LICENSING.md` corrected**: its TL;DR grouped OpenStreetMap with OGL and TfL
  as "similar". **ODbL 1.0 is share-alike**, which for a paid B2B product is a
  materially different obligation. `privacy.html` had described it correctly
  since 2026-08-03, so the two documents disagreed and the **more permissive
  reading was the one in the licensing file**. Now records the three reasons
  current use is very likely outside the Derivative Database trigger, the
  load-bearing one being that healthcare scoring comes from
  `data/borough-extra.json`, not from OSM.

### 2026-08-04 - the DEFRA raster maps a COVID year, and the band mapping was built for the wrong dataset

**Deployed:** the consumer site, `/pricing`, `/api/`, `/score-demo/*` and the
prototype. **Not deployed:** the signup Lambda's new `upgrade` block, and
`privacy.html`.

- **The dB-to-quiet curve was re-derived, and the premise three documents
  rested on was false.** `AUDIT_REPORT.md` said "every DEFRA value is above
  55 dB"; `BAND_MAPPING_ANALYSIS.md` said "there is no 45-55 dB contour to
  score against" and recommended **no code change** on that basis. Reading
  `data/defra_lden_2022.tif` directly refutes both: **2,359,172 valid cells
  spanning 40.0 to 88.9 dB**, and 40.0 to 73.0 dB at London postcode centroids
  with a **median of 51.0**. The band table had been derived for DEFRA's
  *published reporting bands*, which do begin at 55, and then applied to the
  *raster*, which begins at 40 - so its top bucket spanned 40.0-55.0 dB and put
  **80.4% of every measurement we hold (15,173 of 18,862 postcodes) on a flat
  10.0**. `lden_db_to_quiet` is now a continuous ramp between two cited
  thresholds, 10.0 at WHO's 45 dB to 0.0 at ~63 dB Lden: **101 distinct values
  instead of 5**, Heathrow **7.5 to 2.7**. 16 tests.
- **DEFRA Round 4 maps 2021, a COVID year, and every surface fed by it errs
  quiet.** Round 4 documentation calls the result "a highly anomalous
  situation". London City flew **12,921 movements in 2021 against 80,751 in
  2019** - 16%, or **-8.0 dB** on a logarithmic energy sum. The prototype's
  noise panel now names the year; so does the consumer map legend, which had
  said "Round 4, 2022 data" when 2022 is the *publication* year. **Re-anchoring
  needs Round 5 (~2027); no correction factor has been invented.**
- **A site-defect finding was raised and then retracted the same day.** The
  raster/Haversine gap concentrated at London City (+4.03 against Heathrow's
  +1.97) looked like the airport term being distance-only. The COVID
  differential explains essentially all of it, so the "2,007 postcodes shown at
  2.5/10" figure is withdrawn as evidence. **The mechanism is still real** - the
  airport term uses `min(distance)` across all five airports while the heliport
  term beside it is movement-weighted - **but its magnitude is now unmeasured.**
- **The raster tier stays quarantined**, on a third condition nobody had listed:
  the consumer site scores quiet from Haversine and cannot read the raster, so
  lifting the flag re-opens the site/API divergence across 18,862 postcodes -
  and the parity test would not catch it, because the geometry it compares still
  matches.
- **Professional's score ceiling is published**, completing the 2026-07-29
  decision: 100,000 requests/month under a **fair-use ceiling of 1,000,000
  scores/month**. Free's ceiling is an arithmetic identity; Professional's is a
  contractual cap deliberately below the product (100,000 x 100 = 10,000,000),
  and `scoreCeilingBasis` now marks which is which.
- **The Article 28 sub-processor register was materially incomplete and its
  residency claim was false.** It stated the request body "never leaves UK AWS
  infrastructure during processing"; the `nhs` Lambda sends lat/lon to
  **`overpass-api.de` in Germany**. Ten rows added across server-side upstreams
  (TfL, MHCLG, HM Land Registry, Overpass) and browser-contacted third parties
  (Google Fonts, GitHub, US DOT, EPA, FEMA). **Google Fonts is recorded as an
  open compliance item, not as compliant.**
- **`quiet` measures aircraft noise only.** README and METHODOLOGY both said
  "Aviation + road noise impact"; there is no road-noise term in the engine. The
  live consumer surfaces were already correct.
- **Gate and deploy coverage:** `backend/tests/` was outside every ruff target;
  `web-deploy-all` covered 4 of 15 public surfaces while being named "all", so
  eleven live files had no deploy command (audit finding 38). Both closed.
- Also: audit findings 30, 49, 53 and 62 closed; the `/api/` sample response and
  README's, both wrong in every field, replaced with live captures; README's
  persona count corrected from five to eight.

**Second half of the day — everything below is now DEPLOYED.**

- **The site and the API disagreed on 13% of London postcodes, and every
  existing parity guard was blind to it.** Found by driving the live site with
  `tests/rehearse.mjs` and diffing against `/v1/score`: SW11 1AA rendered
  **6.5** against the API's **6.4** while *every component matched exactly*
  (5 / 6.7 / 4.3 / 8). `calcScores` rounds components to 1 dp for display and
  the postcode panel recombined **those rounded values** — double-rounding,
  where the API sums at full precision and rounds once. Measured over 30 random
  live postcodes: **4 of 30, in both directions** (W3 7BN site-high, SW12 0DL
  site-low). `calcScores` now also emits `scoresRaw`; anything recombining into
  a total reads that. The **borough** score was always correct — only the
  postcode panel re-derived from rounded values.
- **New gate: `site == /v1/score`.** The three existing parity guards all
  compare *inputs* — geometry, weights, components — which is exactly why the
  above survived. This one compares the **output**: the number a user sees
  against the number a customer receives. Proven able to fail against the real
  pre-fix build, reproducing all three divergences and correctly passing the
  postcode that never diverged. Advisory for now.
- **New gate: `deployed == source`.** Compares all 14 public surfaces against
  what CloudFront actually serves. `privacy.html` had been corrected in git —
  removing a **false** claim that request data "never leaves UK AWS
  infrastructure" — and then sat unpublished, so the live policy kept saying
  something untrue. Advisory, because drift between commit and deploy is the
  expected state.
- **`?methodology=` version pinning is withdrawn, not fixed.** It was promised
  in three places including a **contractual 14-day grace period**, and the
  parameter is read nowhere in the Lambda — a caller passing it was silently
  ignored while believing they had pinned. Real pinning needs retained data
  vintages *and* retained formula paths; it will be built when a contract
  requires it. `?compare=previous` and `/v1/changes` cover the "what moved and
  why" case meanwhile. §16's "currently 3.1" was also stale by four versions.
- **Cloud review acted on.** It caught an assertion I orphaned earlier the same
  day — inserting tests mid-method split `test_gate_can_actually_fail`, leaving
  it asserting only `Limit > 0` while its comment still promised the gate could
  go red. Also flagged the OpenAPI spec, which I had edited that morning and
  still left out of sync with the Lambda's new `upgrade` block *and* carrying
  two "aviation + road noise" strings the correction wave had fixed elsewhere.
  A `348` vs `334` disagreement it reported as a mistranscription turned out to
  be **two correct measurements of different questions**: 334 postcodes sit at
  or above the 63 dB floor, 348 *read* 0.0 once `round(x, 1)` is applied.
- **Backend deployed.** `SignupFunction` now returns the `upgrade` block;
  `ScoreFunction` shipped the re-derived quiet curve and the widened vocabulary
  guard, verified **unchanged in production** as intended — the curve is live
  but dormant behind the quarantine.
- **CLAUDE.md's documented backend deploy could never have worked**: it sourced
  `../.env`, which does not exist, and the `&&` chain aborted the whole deploy
  rather than failing on a missing token.

### 2026-08-03 - prototype stops publishing invented noise readings

- **The 3D prototype presented fabricated decibel figures at named real
  locations as if measured**, under a pulsing green "live" dot. Both the levels
  and the distances were wrong: Hounslow was labelled 2.1 km from Heathrow at
  72.4 dB when it is 6.5 km at 57.6 dB - overstated by **14.8 dB** - and
  Westminster was given 48.2 dB where DEFRA publishes no contour at all.
- **Values now come from the DEFRA Round 4 (2022) Lden raster**, sampled at each
  location, with real great-circle distances. Westminster reads "below 55,
  unmapped", because that is what the source says. The heading states these are
  annual averages and not live readings.
- **The traffic and weather rows are labelled ILLUSTRATIVE** and the fake live
  dot is gone. Those numbers are animated to look like a feed - Flights Today
  jitters on a sine wave, Peak Movements calls `Math.random()`, METAR Age ticks
  up as a counter. Simulated data is fine in a demo; simulated data dressed as
  live is not.
- The flight panel's status dot is deliberately unchanged: it goes amber with
  "TRACKED FLIGHTS (SIM)" when no feed is connected, which is the honest pattern
  the noise block lacked.
- **No critical or high findings remain on any web surface.**


### 2026-08-03 - dead code, gate coverage, and honest contact details

- **Removed a dead `DEFRA_WMS` block and two CSP grants it was the only reason
  for.** The block was declared and never read; `environment.data.gov.uk` and
  `ukair.maps.rcdo.co.uk` appeared only there and in the policy, so the page was
  granting network access to two hosts it never called. CSP: 12 hosts to 10. The
  other three carry live layer URLs and stay.
- **`changes.html` was excluded from html-validate AND the API-URL drift check** -
  the one public page missing from both, and the one most likely to be edited
  during a vintage roll. Both gates now cover 8 of 8.
- **21 school notes named retired Ofsted grades** beneath a Progress 8 badge. The
  grades are now marked historic; the named schools stay. Not rewritten borough
  by borough, because inventing replacement prose is what produced the Ofsted
  bands in the first place.
- **Three documents cited `index.html:1118-1247` as the quiet algorithm.** Those
  lines are CSS. All three now name `calcScores()` instead.
- **Two disclosure addresses disagreed.** `SECURITY.md` gave a personal Gmail
  while `security.txt` gave `support@skyscore.co.uk`; the same file also gave the
  personal address for SAR requests while `privacy.html` and `SUBPROCESSORS.md`
  publish `support@`. All aligned.
- **The DEFRA raster quarantine stands, now for a measured reason.** The hybrid
  chain discriminates fine (12 distinct values) but scores airport-adjacent
  postcodes *quieter* - perfect 10.0s go 5.7% to 13.8% - because every DEFRA
  value is above 55 dB and the band mapping awards 55-60 dB a 7.5/10 against a
  WHO aircraft guideline of 45 dB. Unblocking it means re-deriving the 55+ bands.


### 2026-08-03 - a stale-cache bug users could hit, and keyboard access

- **Users could be served crime data days out of date.** `index.html` fetched
  `data/borough-extra.json` with `cache: 'force-cache'`, which serves any cached
  copy **without revalidating**, and the S3 object carried **no `Cache-Control`
  at all**. Between them a browser could pin the file indefinitely. Reported by a
  user seeing a London median of 91.0 against the live 87.4, and "offence
  breakdown not published" on a borough that has one. Now `no-cache`
  (revalidate), with an explicit header set in the Makefile.
- **No service-worker bump could have fixed that.** `sw.js` VERSION bumps evict
  the *service worker's* caches; this was the *browser's HTTP cache*, which
  `force-cache` had opted out of freshness checks entirely. Worth knowing before
  reaching for a VERSION bump as the remedy for stale content.
- **The ranking table and saved postcodes are now keyboard-operable.** 128 rows
  bound `click` alone, so keyboard, switch and voice users could not activate any
  of them (WCAG 2.1.1). Table rows deliberately do **not** carry
  `role="button"` - that would strip the cells from the accessibility tree and
  cost screen-reader users the borough, score and rank. Guarded by a behavioural
  e2e test, because axe cannot see a `<tr>` with a click listener and no role.
- **Two faults in the crime checker, both found by chasing the cache bug.** The
  ONS workbook carries footnote suffixes (`"City of London[note 8]"`), so exact
  name matching silently excluded the one borough `--check` exists to flag while
  reporting "in step with ONS". And the London median folded in the Metropolitan
  Police **force-level aggregate**, so every `vsLondonMedian` ratio was computed
  against a cohort containing its own summary - **12 of 96 published ratios were
  wrong**. Westminster's headline driver moves 25.2x to 25.5x.
- **`--check` now fails on drift only.** The City of London case is permanent, so
  failing on it would leave the gate red for ever, which is how a gate stops
  being read.
- **A live EPC credential was redacted** from `archive/prototype-2026-03/`, which
  is tracked and public. **It remains in git history**; removing it needs a
  rewrite and is the author's call.


### 2026-08-03 - API flight paths trimmed; quiet rises across a third of London

- **The API was scoring noisier than the consumer site for the same postcode, and
  had been for three months.** The 2026-05-07 corridor trim, audited against the
  DEFRA Lden raster, reached `index.html` and `scripts/audit_flight_paths.py` but
  never the score Lambda. `/v1/score` kept **85 waypoints across 12 corridors**
  against the site's **50 across 10**, including two whole corridors the audit
  had removed.
- **Measured, not estimated:** across 7,239 live London postcodes, site and API
  disagreed on `quiet` for **2,503 (34.6%)**, with the API noisier in **100%** of
  the disagreements. Correcting it raises `quiet` by **1.0 to 4.0** for that
  34.6% and lowers it nowhere, because surplus geometry can only add noise.
- **No methodology version bump.** No weight, threshold or formula changed; only
  the geometry the existing formula reads.
- **Guarded so it cannot recur.** Two tests now compare the Lambda against
  `index.html` directly, verified to fail by restoring a trimmed corridor. Until
  now nothing could have caught it: the pytest suites only read the Lambda,
  Playwright only reads the site, and each half was internally consistent.
- **Heliports are now the only remaining site/API difference**, documented in
  METHODOLOGY §4.5.
- **Native bundle fixed at source.** `mobile/scripts/copy-web.mjs` filtered
  `data/` by `.png`, silently excluding `borough-extra.json` and both boundary
  files, so the shipped app scored liveability at a flat default for every
  borough. Now an explicit allow-list that **fails the build** when a required
  file is absent. The shipped binary still needs a rebuild and resubmission.
- **Website:** the search pin now visibly moves between nearby areas instead of
  the map re-centring on every search; a failed borough-data load is disclosed
  rather than silently scoring defaults; the neighbourhood ranking applies the
  heliport term the postcode panel already did; and 184 em dashes were removed
  from the deployed pages, with a preflight gate to keep them out.

### 2026-08-03 — DEFRA raster quarantined; quiet scores corrected downward

- **The loaded noise raster was wrong, and had been serving production since
  ~26 July.** `london-flight-map-noise-raster` stores **58.2 dB Lden for TW6 1AP,
  a postcode inside Heathrow Airport**, where DEFRA Round 4 contours exceed
  75 dB near the runways. It also stores an identical, exactly round **35** for
  postcodes as far apart as E1 8BL and N4 1AA — a background fill, not a
  measurement. DEFRA maps only down to the 55 dB reporting threshold, so
  *absence of data* had been written as though it meant *quiet*.
- **Quiet had collapsed to two values across all of London.** Through the
  documented band mapping (`<55 → 10.0`, `<60 → 7.5`) those two inputs are the
  only outputs the table can yield. The component carried almost no signal and
  erred **optimistic** — the one direction a noise product cannot be wrong in.
  Responses could contradict themselves, reporting `noiseImpactBand: "severe"`
  beside `quiet: 10.0`.
- **It also explained a site/API divergence.** The consumer site has always
  computed Haversine client-side, so it published different numbers from the API
  for the same postcode: SW1A 1AA scored **7.1 via the API and 5.2 on the site**,
  with `afford`, `growth` and `live` matching to the decimal. The site was right.
- **Quiet now resolves on the Haversine tier**, already documented in
  METHODOLOGY §4.5. Scores fall where the raster inflated them: Heathrow
  **7.5 → 0.0**, Hounslow **7.5 → 1.0**, Finsbury Park 10.0 → 6.0. This is the
  correction, not a regression. `quietResolution` no longer returns `'raster'`.
- **No methodology version bump.** No weight, threshold or formula changed and
  both tiers were already documented; only which tier answers has changed.
- **Guarded by a test that was verified to fail**, asserting a postcode inside
  Heathrow scores ≤ 3.0 against the table's real stored value. The assertion is
  absolute rather than comparative on purpose: "Heathrow beats Finsbury Park"
  passes on the broken data (7.5 vs 10.0), which is why this survived a week.
- **Corrected 2026-08-03 (same day, second pass): there is no loader bug.** This
  entry originally called the table invalid and named a CRS mismatch as the likely
  cause. The raster is genuine, the projection is correct, and the stored values
  reproduce exactly when sampled. The defect is **coverage** — 89.5% of London
  falls outside DEFRA's aircraft contours, and filling those with 35 dB rendered
  *not measured* as *perfectly quiet*, putting 98% of the city on one value. The
  loader now skips uncovered postcodes; the quarantine remains because the stored
  rows still hold the old fill and because §4.1's bands score a genuine 58.2 dB
  reading at Heathrow as quiet 7.5.
- **Notice:** the API has no paying customers as at this date, so this ships with
  this changelog entry as the record.

### 2026-08-02 — Schools re-sourced to Progress 8; three crime rates corrected

- **Methodology v3.5: the schools input is now DfE Key Stage 4 Progress 8.**
  The previous input was a four-value vocabulary (`outstanding`/`excellent`/`good`/`mixed`
  → 10/9/6/3) documented as "anchored to the Ofsted distribution". It was not:
  checked against the Ofsted management-information release (30 June 2026, 21,957
  schools), **no threshold on "% Good or Outstanding" reproduces the stored bands** —
  `excellent` spanned 90.9–100% and `good` spanned 83.3–100%, so **Westminster at 100%
  was banded `good` while Richmond at 100% was banded `excellent`**. The bands were
  editorial. The measure behind them had also been withdrawn: Ofsted abolished
  single-word overall-effectiveness grades in **September 2024**, only ~44% of schools
  still carry one, and that remainder is shrinking *and* non-random. Schools now scores
  continuously as `clamp(5.0 + 5.0 × p8, 0, 10)`, whose anchors are external constants
  (0.0 = national average, ±1.0 = a full grade per subject against pupils with the same
  KS2 baseline) rather than cohort extremes. Being intake-adjusted also stops school
  quality re-importing the affluence already priced into `afford`.
- **London goes from 2 distinct schools sub-scores to 25.** Wandsworth's headline moves
  6.7 → 6.4 (P8 +0.33 against a London median of +0.30); Camden 7.8 → 7.1.
- **Three London crime rates were compressed to fit the formula, not drawn from source.**
  **Westminster held 175 against an actual 355.5**, Kensington and Chelsea 95 against
  145.8, Camden 130 against 173.3 — all three understated, so all three scores fall.
  Corrected against ONS *Crime in England and Wales: Police Force Area data tables*,
  year ending March 2026, Table C4. **[Corrected 2026-08-03: this entry claimed the
  other 29 boroughs already agreed within 10 per 1,000. Generalised from three spot
  checks, and false — 29 of 33 disagreed with the cited release, seven by more than
  10 per 1,000. All were corrected on 2026-08-03; see that entry.]** The 50/15 band is unchanged: on true figures it clamps once in 43.
- **Vintage warning.** Progress 8 **cannot be calculated for 2024/25 or 2025/26** — those
  cohorts sat KS2 in the cancelled 2020 and 2021 windows — and DfE announced in April
  2024 that there is no replacement. **2022/23 is the terminal vintage until 2026/27.**
- **Defaulted components can no longer read as measurements.** Responses now carry
  `context.liveResolution` (`measured` / `partial` / `unavailable`), plus
  `comparisonUnavailable` where no prior vintage exists. City of London is the only
  London borough with no Progress 8 figure and falls back to the legacy band.
- **Notice:** the API has no paying customers as at this date, so this ships with this
  changelog entry as the record.

### 2026-07-31 — Growth rescaled to a dual anchor

- **Methodology v3.4: a flat market now scores 5.0, and both tails are legible.**
  The v3.2 formula scaled every borough against the fastest riser and clamped at
  0, so all fourteen falling London boroughs collapsed onto a single value —
  Ealing at −0.3% scored exactly what the City of London scored at −28.2%, and
  the API published a caveat conceding that growth "cannot tell a slight dip
  apart from a steep fall". Growth now anchors 0% trend at **5.0**, scales risers
  across 5–10 against the fastest riser and fallers across 5–0 against the
  steepest faller, each tail to its own extreme so that London's −28.2%…+5.0%
  spread does not compress every rising borough into the top sixth of the scale.
  The cohort goes from **17 to 28 distinct growth values**, and only the steepest
  faller now sits on the floor.
- **Fixed a live sub-zero score in the neighbourhood view.** `index.html` carried
  a third, separate growth formula that was neither clamped nor guarded against a
  falsy zero: a City of London postcode computed **−56.4** on a 0–10 scale, and a
  legitimate trend of `0` was silently replaced with an invented +3%. On the
  `investor` persona — the only one weighting growth, at 0.40 — that dragged the
  headline total more than 22 points negative. All three implementations (API,
  borough view, neighbourhood view) now share one formula, verified identical
  across all 38 boroughs.
- **No persona except `investor` sees a headline change.** v3.3 had already set
  growth to 0.00 everywhere else, so the component is published but unweighted;
  `investor` totals move materially. NYC moves more than London because its whole
  cohort is rising and now scores against the absolute 5.0 anchor rather than its
  own fastest riser (Manhattan 3.6 → 6.8).
- **Explanations rewritten to match.** `why.workings` and the prose steps now
  describe the anchor and name the steepest-fall benchmark instead of asserting a
  floor. The retired caveat is gone, and a regression test asserts that mild and
  severe falls stay distinguishable so the v3.2 collapse cannot return.

### 2026-07-30 — Growth reweighted, explanations rewritten, third-party assets vendored

- **Methodology v3.3: growth is weighted for the `investor` persona only.** In
  the Q1→Q2 refresh growth accounted for **87% of all score movement** across the
  33 boroughs; excluding it, the largest change anywhere in London was 0.62
  points, while nothing physical about any borough had changed. Quiet,
  affordability and liveability describe durable attributes of a place; price
  growth is a mean-reverting market series that METHODOLOGY §4.3 already stated
  does not predict future returns. Each persona's former growth weight was
  redistributed across its remaining three factors in proportion, so relative
  emphasis is unchanged and all eight still sum to 1.0. Wandsworth moves 5.3 →
  6.7 under balanced weights, purely because a floored growth component had been
  dragging it down for a reason that says nothing about Wandsworth.
- **Movement is reported even where it is not counted.** A zero-weight factor is
  no longer listed as a driver contributing +0.00, but `why.unweighted[]` reports
  it and `/changes` renders a "Moved, but not counted here" block — otherwise
  "the market clearly moved, why didn't my score?" goes unanswered.
- **`/v1/changes` and `?compare=previous` now explain *why* a score moved.**
  `attribution[]` decomposes the change exactly (score is a weighted sum, so
  `Δscore = Σ wᵢ·Δcomponentᵢ`), `why.drivers[]` carries plain-English steps and
  the actual workings with the benchmark named, and `marketContext` gives the
  city-wide picture. `weights` is published so a caller can reproduce every
  contribution; `attributionSum`/`roundingResidual` state the rounding gap rather
  than hiding it. No model generates any of it.
- **`/changes` is dated throughout.** Column headers read "Score Q1 2026" and
  "Score Q2 2026" instead of "then"/"now", set from the API vintages so they
  cannot drift, plus a dated heading and tab title.
- **A 19.2 MB third-party download no longer gates first paint.** `init()` awaited
  borough boundaries fetched from `raw.githubusercontent.com` — all 380 GB local
  authority districts, ~347 of them discarded in the browser — before revealing
  the app, and the listed fallback URL had been returning 404. Now a 123 KB
  same-origin trim (`scripts/build_london_boroughs.py`), precached by the service
  worker. d3 is self-hosted too (byte-identical to the CDN copy, verified against
  the SRI hash already pinned in the markup) and `d3js.org` is out of the CSP.
- **Brentwood, Essex was being drawn as a London borough** — the old filter used a
  bare substring test, and the borough key `Brent` is a prefix of `Brentwood`. It
  was also feeding the map projection an outlier ~30 km north-east.
- **Searches now have deadlines and stop lying about failures.** The
  AbortController only ever fired when a newer search superseded an older one, so
  a single search on a stalled network waited on the browser default; and every
  failure rendered "NOT FOUND — area or borough not found", telling users a valid
  postcode did not exist. Now 5s/8s timeouts and a "CONNECTION ISSUE" state with
  a working retry.
- **`tests/test_persona_parity.py` added.** `index.html` scores client-side from
  its own copy of PERSONAS and nothing linked it to the Lambda's, so the site
  could silently disagree with its own API about a score.
- **NYC borough boundaries vendored too — the same fix, one city late.** London
  was moved same-origin above, but switching the map to New York still issued a
  **2.67 MB** cross-origin fetch to `raw.githubusercontent.com` at the moment of
  the click, precached by nothing, failing into a bare `console.warn` that left
  the outlines silently absent. Now a 238 KB same-origin build
  (`scripts/build_nyc_boroughs.mjs`), precached by the service worker, with the
  remote kept only as a mid-deploy fallback and a spoken message when both fail.
  Unlike London there were no surplus features to drop — the source is already
  the five boroughs — so the 83% cut comes from Douglas-Peucker simplification at
  ~6 m, which stays under half a pixel at the map's maximum zoom (worst
  bounding-box shift measured at 4.0 m against ~11 m per pixel).
- **`tests/smoke-local.mjs` asserted "no `raw.githubusercontent.com`" while only
  ever loading London.** The NYC fetch above survived a wave because nothing
  exercised the city switch. The smoke test now clicks through to New York and
  re-checks the same properties there, and `tests/failure-path.mjs` covers an
  offline city switch. Noted in that file: Chromium's offline emulation does not
  apply to loopback, so the offline assertion is only meaningful against a remote
  base — the precache assertion is what goes red locally.

### 2026-07-27 — Bulk export was missing its OGL attribution

- **The bulk scoring CSV shipped with no attribution at all.** It is a derived
  work — every row carries an ONS NSPL centroid and a DEFRA-derived quiet score
  — so OGL v3.0 attribution survives into it, and handing a customer a bare
  file would put **them** in breach as well as us.

  `scripts/load_nspl.py`'s own docstring had warned about exactly this: *"The
  attribution obligation SURVIVES INTO ANY DERIVED EXPORT. The Enterprise
  'score your whole city' CSV is such an export."* The warning predated the
  exporter and was not consulted when it was built.

- **Now attributed in two places, deliberately.** A `sources` column on every
  row — the copy that cannot be separated when a customer emails the CSV on its
  own — plus a companion `<output>.sources.txt` carrying the full notices, the
  OGL link, and the ONS/OS/Royal Mail copyright.

- **Both generated from the API's own `build_sources()`**, so the export and
  the live `sources` array cannot drift; and the companion file is written
  **after** the run, because `build_sources()` only credits ONS once the local
  NSPL tier has genuinely served a lookup. A file claiming ONS provenance for a
  run that had fallen back to postcodes.io would be a false claim in a
  customer-facing document.

- **5 tests** (`TestAttribution`) pin it, including that *unscored* rows carry
  attribution too — a customer filtering to failures must not end up with an
  unattributed file. Root suite 167 → **172**. `LICENSING.md` gains a "Derived
  exports" section and a row in the attribution-surfacing table.

### 2026-07-27 — Accessibility: scan the whole funnel, not just the homepage

**Deployed and verified live** (user-authorised): the deployed HTML carries each
fix, **8/8 axe scans pass against production**, and the full preflight is green
including e2e.

- **`cloudfront:GetInvalidation` + `ListInvalidations` added to
  `backend/iam-policy.json`** (still to be applied). Found during this deploy:
  `flightmap-dev` can *create* an invalidation but not read its status, so
  `aws cloudfront wait invalidation-completed` fails and a deploy cannot
  self-verify. Every other CloudFront resource already had a `Get` beside its
  `Create`; invalidations were the lone exception.

- **A regression only a screenshot caught.** The first Swagger fix used a bare
  `#swagger-ui small`, which also matched the `<small>` used for tag-section
  descriptions — painting a dark bar over the "Score" header and hiding its
  text. **axe reported zero violations**, because a dark bar on a dark bar has
  excellent contrast. Contrast tooling scores the legibility of what is there,
  not whether the layout survived.

- **The axe scan covered `/` and nothing else.** That page had already had
  three a11y waves run over it, so the suite reported a clean sweep while the
  B2B funnel — the pages shown to investors and pilot prospects — had **never
  been scanned**. Now covers all **8** public pages. `/pricing`, `/privacy`,
  `/api/`, `/changes` and `/` were already clean; the three `score-demo`
  pages were not.

- **Threshold raised from `critical`-only to `critical` + `serious`.** Every
  defect below is `serious` — under the old threshold, scanning those pages
  would *still* have passed them.

- **`status.html` had no global `a` rule at all**, so both footer links fell
  through to the browser default `#0000ee` on a `#06070d` background —
  **2.14:1** against a 4.5:1 requirement. Effectively invisible, live since
  the page shipped.

- **Links distinguished by colour alone** on all three pages (1.49:1 where
  3:1 is required), underlined only on `:hover` — no use to touch or keyboard
  users. Underline is now permanent.

- **Swagger UI's server `<select>` had no accessible name** — axe rates this
  **critical**; a screen reader announced it only as "combo box". Also fixed:
  method badges (white on pastel, ~2:1), the version badge, and description
  links (`#4990e2` on white, 3.1:1). All fixed from the page's own `<style>`
  and an `onComplete` hook rather than by editing the vendored bundle, so a
  Swagger upgrade cannot silently revert them. Badge **fills** were darkened
  rather than text recoloured, preserving the blue-GET / green-POST coding.

- **`nested-interactive` left failing and excluded by name, on that page
  only.** Swagger renders each operation summary as a `<button>` containing a
  `<button>` — an upstream defect; patching the bundle would be overwritten on
  upgrade. Scoping the exclusion to one rule on one page keeps every other
  rule enforced there. Re-check on the next Swagger upgrade.

- Verified 0 critical/serious on all three pages against a local server,
  since the suite's `baseURL` is live CloudFront.

### 2026-07-27 — `/preflight` stops lying

The gate lied in **both directions in a single session**, which is how a
2.5-month outage hides behind a green suite. Rewritten as a real, runnable
script with real exit codes: `scripts/preflight.sh`, wired to `make preflight`,
`npm run preflight` and the `/preflight` skill so all three run the same checks.

- **False green.** `make preflight` reported success while running *nothing*:
  `make` is not on PATH in Git Bash here, and every check in the old skill was
  piped to `tail` — a pipeline exits with the status of its **last** stage, so
  no failure could ever surface. Nothing in the new script pipes a check whose
  exit code matters, and it is verified to exit 1 on an injected defect.

- **False red.** Playwright reported 14 failures that were all spurious; it
  runs against the *live* CloudFront site and the uncapped worker pool produced
  timeouts indistinguishable from assertion failures. Pinned to `--workers=2`
  (measured: 14 failed / 2 passed at default, 16 passed at 2).

- **A silent gap: the root test suite was never in the gate.** Only
  `backend/tests` ran, so all **167** root tests — the NSPL loader, the bulk
  scorer, the handler contracts — were unguarded before every commit to date.
  Now blocking. ruff coverage likewise widened from `backend/lambdas` to
  `scripts/` and `tests/`, which fixed 6 pre-existing findings.

- **A no-op reading as a green tick.** The `pip-audit` step looped over
  `backend/lambdas/*/requirements.txt`, which matches nothing (no Lambda has
  one), and swallowed the result with `|| true`. Removed.

- **Prettier is now advisory, and says so.** Every HTML/JS file in the repo
  deviates; bringing `index.html` into line is a **19,205-line diff on an
  8,462-line deployed file**. That is a decision to review, not a pre-commit
  chore — and a permanently red gate is an ignored gate.

- **The API-URL drift check is a real file**, `scripts/check_api_url_drift.sh`,
  rather than a fenced block in a markdown document that only ever ran inside a
  model's head.

- **`SECURITY.md` corrected.** It claimed "`npm audit` clean (0 vulnerabilities,
  verified 2026-05-07)"; the dev tree now carries 4 high-severity advisories.
  The accurate statement is stronger: `dependencies` is **empty** and the site
  has no build step, so nothing from `node_modules` ships, and
  `npm audit --omit=dev` reports **0**. The 4 highs are lint tooling on
  developer machines only.

### 2026-07-27 (later) — Offline city-scale bulk scorer

- **`scripts/score_bulk.py` is new** — the Enterprise "score your whole book /
  whole city" deliverable and the pilot demo artefact, unblocked by the NSPL
  table finishing its load on 2026-07-26. Takes a CSV or postcode list, emits a
  scored CSV. `make score-book IN=book.csv OUT=scored.csv`.

- **Zero methodology drift by construction.** It does not reimplement scoring:
  it imports the score Lambda and calls **`resolve_query()`**, the exact
  function the live API calls one layer below HTTP. Every threshold, weight,
  persona, borough alias, NYC ZIP mapping and terminated-postcode rule is
  therefore shared with production structurally rather than by discipline —
  reimplementing would have reopened the class of problem audit I4 closed.

- **Why offline rather than an endpoint:** `/v1/score/batch` caps at 100
  queries inside a 28s Lambda timeout, so a 100,000-address book is 1,000 calls
  — the entire monthly free-tier quota. Offline the same work costs ~£0.02 of
  DynamoDB reads and no quota at all.

- **Every input row appears in the output** (decision, Bill, 2026-07-27), with
  a machine-readable `status` and a plain-English `note` for anything unscored.
  A silently short CSV looks complete and is not — the same failure shape as
  the `UnprocessedItems` trap, but worse here because the reader is a customer
  who cannot distinguish a deliberate exclusion from a bug.

- **The `not_found` note suggests a retired postcode; it never asserts one.**
  A 404 for a terminated postcode is byte-identical to one that never existed
  (deliberate public API surface, audit L5), so the cause is not observable
  from the response. The note points at `--include-terminated` instead.

- **Customer columns are carried through**, so the output reconciles row-for-row
  against their input rather than needing a join on postcode — which is lossy
  exactly where property books are densest, since a block of flats shares one
  postcode. A column colliding with ours is renamed `src_*` so it can never
  overwrite a computed value.

- **Import order is load-bearing and handled.** `score/app.py` reads
  `POSTCODE_TABLE` / `NOISE_RASTER_TABLE` at *module* level, so the script sets
  them before importing. Getting this wrong routes an entire run through
  postcodes.io — the free community service the NSPL table exists to stop
  depending on — while still appearing to work.

- **22 tests** (`tests/test_score_bulk.py`), all offline, covering the customer
  contract rather than the scoring: every row survives, one exploding row does
  not kill a 100k run, passthrough cannot overwrite computed columns, Excel BOM
  headers still parse. Root suite 145 → **167**.

- **Measured the same day, on a 5,484-postcode book spanning all 33 boroughs**
  (28-core machine, **100% score rate**): 86.7 rows/s at 4 workers, 371.1 at 16,
  **500.2 at 32**, and **360.6 at 64** — throughput *peaks at 32 and falls at 64*,
  the same client-CPU bound (TLS + SigV4) the NSPL loader hit. Default raised
  16 → 32. `--workers` is not a speed knob above that.

- **That settles the `BatchGetItem` follow-up: not worth building.** It had been
  earmarked as the same ~25× win it was for the loader. Reads turn out to be far
  cheaper than the loader's writes — a 100,000-address book extrapolates to ~3–4
  minutes — so there is no user-visible problem left to solve, and it would cost
  a second interpretation of NSPL rows outside `_lookup_postcode_local`. Measuring
  beat reasoning by analogy. (The 100k figure is an extrapolation; the largest
  real run to date is 5,484 rows.)

### 2026-07-27 — NSPL loader moved to BatchWriteItem; batch-metering decision documented

- **`scripts/load_nspl.py` now writes with `BatchWriteItem`** (25 items per
  signed request) instead of one `PutItem` per row. The measured 5.80-hour full
  load was client-CPU-bound on 2.7M separate TLS handshakes and SigV4
  signatures, not throttled by DynamoDB; this removes ~96% of those round trips.
  The per-item design only ever existed because the IAM action was not granted.

  **The next full load is unmeasured.** Expect well under an hour, but no figure
  is quoted here until a real run produces one — this docstring was already
  wrong by 10× once, in the optimistic direction, for exactly this reason.

- **The `UnprocessedItems` retry loop is load-bearing, not defensive.**
  `BatchWriteItem` reports partial failure as an HTTP **200 with a non-empty
  `UnprocessedItems` map**, never as an exception, so boto3's adaptive retry
  cannot observe it. Dropping that map would lose rows while `run_load` still
  credited them to `written` and checkpointed past them — unrecoverable, since a
  resume starts *after* rows that never landed. Same class of silent shortfall
  as the checkpoint-ahead-of-writes bug fixed on 2026-07-25. Exhausting the
  retries is therefore deliberately fatal rather than quiet.

- **Degrades automatically when the grant is missing.** On `AccessDeniedException`
  the loader latches back to the per-item path and completes at the old speed, so
  it is safe to run either side of the IAM change. **A roll that still takes ~6
  hours is the signal the grant never landed.** A `ValidationException` (most
  plausibly a duplicate postcode inside one 25-item window, which fails the whole
  request where `PutItem` would simply overwrite) falls back for that chunk only,
  without latching.

- **5 new tests** in `tests/test_load_nspl.py::TestBatchWritePath`, all covering
  ways the swap could lose rows *while still reporting success*. Root suite
  140 → **145**; backend **125** (+8 subtests). The `_FakeDdb` double now models
  `batch_write_item`, partial success, and both fallback exceptions.

- **`backend/iam-policy.json`** gains `dynamodb:BatchWriteItem` and a new
  `CloudWatchLogsOperateOwnGroups` statement (`DescribeLogStreams`,
  `FilterLogEvents`, `GetLogEvents`, `PutRetentionPolicy`, `DeleteLogGroup`)
  scoped to `/aws/lambda/london-flight-map-*`. Between them these would make
  `/aws-debug` function and retire the console-only retention remediation.
  **The file is not the live policy — it still has to be applied.**

- **`BATCH_METERING_DECISION.md` added.** Documents the open decision blocking
  the Professional launch, read from source rather than memory: quota 1,000/month
  × `MAX_BATCH_SIZE` 100 = **100,000 free scores/month**. Newly noted: the quota
  is monthly but the throttle is per second, so a single free key drains the
  whole allowance in **~8.5 minutes** — a burst, not a drip, and the billing
  alarm is not positioned to catch it. Five options, with the recommendation that
  the blocker is not building metering but deciding what the free tier may be
  worth. **Decision still open; nothing implemented.**

### 2026-07-26 (later) — Frontend batch deployed; DynamoDB tables made unloseable

- **Frontend batch is live.** `index.html`, `sw.js`, `js/api-base.js` and
  `score-demo/index.html` had all drifted from S3 — the 2026-07-25 commit was
  committed but never deployed, so the search-flow race (one postcode's EPC and
  sold-price data rendered under a *different* postcode's heading, a terminal
  state that never self-corrects) was live on skyscore.co.uk the whole time.
  Deployed with a 9-path CloudFront invalidation. Post-deploy gates: live web
  serves the CLASSIC layout at 360/390/414 with zero horizontal overflow
  (web/native split intact), live `index.html`/`sw.js` hash byte-identical to
  local, all 8 surfaces 200 with correct content-types, live API suite 5/5.
- **Ordering note for the `api.skyscore.co.uk` switchover.** The `sw.js`
  cache-first fix is now live, but service workers only update on navigation,
  so installed PWAs adopt it on their next visit. `js/api-base.js` still points
  at the raw execute-api URL, which keeps working regardless. Correct sequence:
  **sw.js live (done) → set the Cloudflare CNAME → only then repoint
  `api-base.js`.** Repointing early is what strands installed PWAs.
- **`DeletionPolicy: Retain` + `UpdateReplacePolicy: Retain` on all four
  DynamoDB tables.** This closes two interacting risks at once. `flightmap-dev`
  has no `dynamodb:DeleteTable` grant, so any rollback needing to delete a
  table would be *denied*, wedging the stack in `UPDATE_ROLLBACK_FAILED` with
  no self-recovery path; and the data itself was unprotected. `Retain` means
  CFN never attempts the delete, so the missing grant can never bite and the
  rows survive either way. Applied deliberately **before** the NSPL loader's
  first run — 2.7M rows is hours of loading to rebuild. All four tables updated
  in place, no replacement, no data disturbed (signups 1, favourites 14,
  noise-raster 423,481 all intact).
- **EPC auth-failure handling fixed and deployed.** `lambdas/epc/app.py` now
  treats `403` — what MHCLG actually returns for a rejected bearer token,
  verified against the live service with a control request — the same as `401`,
  so a token expiry degrades to `available: false` and quietly hides the EPC
  panel instead of falling through to a generic `502` that breaks the whole
  property page. `401` is retained alongside it; the upstream contract is not
  ours to assume. The rejection is now also logged at ERROR with rotation
  instructions: the graceful body is indistinguishable from "no data" to a
  caller, and a silently-degrading auth failure is exactly how the signup
  funnel stayed dead for two and a half months. Response shape deliberately
  unchanged — the user-facing contract stays graceful, only the operator
  signal is new. Three tests added (`401`/`403` both degrade, `500` still
  surfaces as `502` so the branch can't swallow unrelated failures, `404`
  still means "no certificates"); 125 backend tests green. Verified live
  post-deploy: `N1 7SX` returns 76 certificates with a summary, `SW1A1AA`
  returns `available: true, count: 0`.
- **NSPL load COMPLETE** — the local postcode tier is live. Self-test green
  (BOM, 36-column header, 33-borough map, spaced-postcode invariant, sentinel
  rule), dry-run item shape verified, 5,000-row smoke test wrote 4,999
  (1 unpositioned, correctly skipped), then the full run:

  | | |
  |---|---|
  | Written | **2,699,393** postcodes |
  | Skipped | 24,203 (unpositioned / no geography / Channel Islands + IoM) |
  | Terminated (tagged `dt`) | 904,453 |
  | London (tagged `b`) | **332,308** |
  | Spaced-form mismatches | **0** |
  | Wall-clock | **5.80 hours** at ~129 rows/s |
  | Vintage | **2026-02** (see the roll note below) |

  `__META__` provenance item written: vintage, row counts, OGL v3.0 source and
  load policy, so the table self-documents which edition it holds.
- **Load verified by spot-check, not by `ItemCount`** (which refreshes only
  every ~6 hours and read 0 throughout). Ten `get-item` probes all correct,
  including the two boundary cases the loader itself nominates: `SW11 1AA` →
  Wandsworth, `E1 6AN` → **City of London** (the borough-boundary check),
  `BR1 1HB` → Bromley with `dt=198412, q=8` as predicted. Controls confirm
  non-London rows carry **no** `b` attribute (`M1 1AA` → Manchester LAD only,
  `EH1 1YZ` → Edinburgh), which is what keeps the existing "borough not
  supported" 404 byte-identical.
- **Vintage debt, tracked:** this is the **February 2026** NSPL edition, loaded
  on 26 July — verified from the data (`max(dointr) = 202601`), not from the
  hardcoded `NSPL_VINTAGE` constant. May 2026 already existed and August is due
  within weeks. Harmless by design: post-Feb postcodes simply miss and fall
  back to postcodes.io, so the tier is degraded-but-never-wrong. **Roll to the
  August edition when it ships**, and grant `dynamodb:BatchWriteItem` first —
  that is the ~25× speedup, not more workers.

### 2026-07-26 — Backend deployed; signup funnel actually fixed (second IAM fault)

- **`POST /v1/signup` returns 201 again**, verified live. The funnel had been
  503'ing for every visitor since 2026-05-07. The 2026-07-25 statement split was
  correct but incomplete — there were **two stacked IAM faults**, and it fixed
  only the second one. The first: API Gateway treats tags as a **separate
  resource path** (`/tags/{arn}`; TagResource is `PUT /tags/{arn}`), so
  `create_api_key(tags={...})` requires a grant on
  `arn:aws:apigateway:*::/tags/*` that the audit I-G hardening never added.
  Denial therefore happened at `CreateApiKey`, before any key existed.
- **`backend/template.yaml`**: `SignupFunctionRole` gains `apigateway:PUT` +
  `apigateway:POST` on `arn:aws:apigateway:${AWS::Region}::/tags/*`, **keeping**
  the `aws:RequestTag/CreatedBy` condition — dropping it would let the Lambda
  tag any API Gateway resource in the account, a wider hole than I-G closed.
- **Deployed**: NSPL `PostcodeTable` created (ACTIVE, empty — the loader can run
  at any time, the score Lambda is forward-compatible); stage throttles applied
  (`/epc` GET 3/6 new, `/v1/score/batch` 5/10 → 10/20, `/v1/score` GET 40/80 now
  declared in source rather than surviving as console drift); CORS and the
  2026-07-24/25 fix waves are live. No resource replacements.
- **Known issue found here, fixed later the same day** (see the entry above):
  `lambdas/epc/app.py` branched on HTTP `401` to return the graceful "token
  invalid or expired" body, but MHCLG returns **`403`** for a rejected bearer
  token. That branch was unreachable.

### 2026-07-25 — Test coverage for the local ONS NSPL postcode-resolution tier

- **`backend/tests/test_score.py` gained `PostcodeTableTests`** (19 tests) over
  the new local tier: the forward-compatibility guarantee (with
  `POSTCODE_TABLE` unset, no boto3 client is even constructed), the
  postcodes.io-shaped return contract, the DDB key format matching what
  `scripts/load_nspl.py` writes, deferral on every failure path (miss, unusable
  centroid, `ClientError`, terminated-without-opt-in), the non-London
  `admin_district = None` case and its byte-identical 404, the
  `?includeTerminated=true` response keys, the unchanged six-key `location`
  shape on live postcodes, and the two cache-leak guards (neither negative nor
  terminated results may be cached).
- **`tests/test_load_nspl.py` is new** (21 tests) over the loader's pure
  `_row_to_item` and its borough map — including the assertion that
  `LONDON_LAD_TO_BOROUGH`'s 33 names are byte-identical to the score Lambda's
  `LONDON_BOROUGHS` keys and each survives `normalise_borough` unchanged. A
  single typo there would 404 an entire borough with no postcodes.io rescue,
  because a local hit never falls back.
- **Loader fix found by those tests**: `_row_to_item` coerced coordinates under
  `except (KeyError, ValueError)`, but `csv.DictReader` yields `None` for a
  short row's trailing fields and `float(None)` raises `TypeError` — which
  would have escaped the row loop (deliberately bare-`except`-free per audit
  I-F) and killed a 40-minute run. Now `(KeyError, TypeError, ValueError)`,
  matching the Lambda's mirror-image guard.
- All fixtures are real rows from the on-disk ONS NSPL 2026-02 edition. No
  network, no AWS, no moto, no new dependencies. **199 tests green**
  (108 root + 91 backend), up from 159.

### 2026-07-24 (night) — Trends feature SHIPPED: ?compare=previous + /v1/changes + /changes page

- **`?compare=previous` on `/v1/score`**: any location rescored against the
  previous quarterly vintage under the current formula — `previousScore`,
  `scoreChange`, price movement. Works per-postcode (raster path included);
  NYC honestly reports zero change. In the `include` filter set.
- **`GET /v1/changes`** (public, keyless): all 33 boroughs'
  quarter-over-quarter movement, sorted by magnitude, with summary. This
  vintage: 6 risers, 25 fallers, 18 moved >0.5; largest fall Barking and
  Dagenham (9.0 → 7.4).
- **`/changes` page** ("What changed this quarter") renders it live, honesty
  note included; linked from both site footers. OpenAPI documents both.
  Deployed end-to-end and verified live.
- **Load harness** (`tests/loadtest.mjs`) gained per-request CSV persistence
  (`CSVFILE`) — demonstrated with a 1,736-request clean capture, every
  request a row (timestamp, status, latency). Gotcha for future runs: a
  freshly-created API key can 403 for ~20s while APIGW propagates — probe
  until 200 before starting a capture.

### 2026-07-24 (later) — Backend deployed · Methodology v3.2 (quarterly refresh + growth clamp) · 100k soak

- **Backend deployed** (user-directed): the CORS critical fix, 28s batch
  timeout, 50-rps stage throttle, and backend fix wave are LIVE. Verified:
  `Access-Control-Allow-Origin: *` from the skyscore.co.uk origin — the
  consumer data panels work again after ~2 months silently broken.
- **Methodology v3.2**: quarterly refresh check (per the published policy)
  found 28/33 boroughs ≥3% adrift from the 2026-Q1 snapshot; all 33
  borough prices/trends refreshed to May 2026 UK HPI in both engines. The
  refresh exposed an unclamped growth formula (negative trends → sub-zero
  scores); v3.2 clamps growth to 0–10. 18 borough scores move >0.5
  (balanced weights); no paying customers, changelog is the notice record.
  Public surfaces (footer, api sample, OpenAPI examples) bumped to 3.2.
- **100k-request production soak** run against the newly-raised limits with
  a temporary key (results in the stress-test workbook + AUDIT_REPORT).

### 2026-07-24 — Legacy test rewrite + full audit (1 live critical) + pilot outreach pack

- **Root `tests/` rewritten** to current handler contracts after 21 tests went
  stale against the May migrations: epc (MHCLG JSON API + `EPC_BEARER_TOKEN`),
  favourites (`X-Device-Token` auth — the old suite asserted the removed
  IDOR-era `userId` contract), nhs (OSM Overpass). 83 root + 62 backend tests
  green at the time; **CI now gates both suites** (`ci.yml`). (Current split:
  108 root + 91 backend = 199 — see the NSPL entry above.)
- **Audit items I4, I6, I14 closed** — I4 resolved by removal, I6 moot (no
  async Lambdas), I14 via a full `PROJECT_DOCUMENTATION.md` refresh (7-Lambda
  truth, real `/v1/*` endpoint table, 3-table DynamoDB schema, historical
  markers on the removed AI features).
- **Full audit** (6 dimensions, adversarially verified) → `AUDIT_REPORT.md`
  §2026-07-24. Headline: **A-0724-C1 (critical, verified live)** —
  `CORS_ORIGIN` pinned to the legacy CloudFront URL silently broke all five
  consumer data panels on skyscore.co.uk. **Source-fixed in `template.yaml`;
  deploys with the pending EPC-token `sam deploy`.** Plus 34 confirmed
  findings and 25 unverified leads (verification cut short by the account's
  monthly spend limit).
- **Outreach**: pilot-first email variants added to `OUTREACH_DRAFTS.md`;
  LOI template + one-pager maintained off-repo (Desktop) — the Haatch
  commercial-proof pack is complete.
- **Production load test (~63k requests, temp key, cleaned up):** single-score
  p50 56ms / p99 83ms at sustained load; **confirmed I4 live** (cold instances
  lose whole 100-query batches to the 10s timeout under concurrency — the 28s
  source fix is validated and waiting on deploy); **new finding A-0724-I12** —
  the stage-wide 10 rps throttle capped every key at ~5-6 req/s regardless of
  usage plan; raised to 50/100 in source (rides the same deploy). LRU race
  (M10) did not reproduce.
- **Pricing page:** pilot card now says the premium over 3× Professional buys
  the evidence (metric design, day-45/90 reviews, founder support), not the
  API calls. Deployed.
- **Same-day fix wave — 18 audit findings closed** (evening): sw.js cache
  poisoning + VERSION bump, status.html quota discipline (5-min
  visibility-aware checks), score-demo NYC currency render, in-sheet mobile
  footer (funnel/legal links finally reachable ≤900px on web), result
  announcements + persona `aria-pressed` + two contrast fixes, privacy.html
  strict CSP, dead CSP hosts removed. Backend (source-only, rides the pending
  `sam deploy`): transport honesty on TfL outages + 400 on bad input, epc
  timeout/JSON handling, batch timeout headroom, weight bounds. 152 tests
  green; e2e 16/16; layout harness clean on web/native/desktop.

### 2026-05-29 — Web/native split + iOS 1.0.21 submitted for review

- **Web/native split** (`3945226`): the mobile bottom-nav redesign is now
  native-app only, gated behind an `is-native` class on `<html>` (added by
  `setupNativeFeatures()` only inside Capacitor). The website (desktop + mobile
  browser + PWA) reverted to the classic bottom-sheet layout; the iOS/Android
  apps keep the redesign. Deployed to CloudFront + verified. See
  `MOBILE_REDESIGN_PLAN.md` v3.
- **Store copy** (`4af9bc5`): iOS "What's New" + Android changelog reworded from
  the v1 four-tab nav (Search/Map/Rankings/Saved) to the v2 three-tab,
  map-as-background design (Search/Rankings/Saved).
- **iOS `1.0.21` (build 21)** submitted for App Store review (2026-05-29) —
  native redesign, iPhone-only, built via Codemagic from `4af9bc5`. Screenshots
  at 1242×2688. Waiting for Review.

### Wave 13.1 → 13.5 — 2026-05-09 (mobile UX + PWA + native iOS/Android pipeline)

Five-part wave that takes Sky Score from "web-only" to "PWA + native iOS + native Android pipeline". 46 files / ~8,700 lines added across five focused commits.

- **13.1 — Mobile UX overhaul + PWA install** (`d7ac20d`): bottom-sheet sidebar replaces the 55/45 vertical split on phones (auto-opens on result; peek state shows search), Legend chip + Layers hamburger above the sheet (matched dark-pill styling), score chips gain non-colour signals (▲/●/▼ glyph + "Strong/Mixed/Weak" word + aria-label, WCAG 1.4.1), footer 8px → 11px on phones, subtitle hidden ≤480px, heliport labels (ELS/DEN/etc.) hidden ≤600px, empty-state quick-search chips. PWA wired up: `manifest.webmanifest` (light theme, scope `/`), two SVG icons (regular + maskable), Apple touch icon + iOS meta tags, `sw.js` (network-first shell, cache-first static, network-only API, stale-while-revalidate fonts), custom Install chip + iOS Add-to-Home-Screen hint, CSP `worker-src` and `manifest-src` directives, `tests/pwa-check.mjs` Playwright smoke test.
- **13.2 — Capacitor wrapper + Codemagic config** (`d2e2cad`): `mobile/` directory with isolated `package.json`, `capacitor.config.ts` (app id `uk.co.skyscore.app`), `scripts/copy-web.mjs` assembles `mobile/www/` from parent web app, 5 plugins bundled (app, geolocation, share, splash-screen, status-bar). Geolocation as the App Store Section 4.2 "Minimum Functionality" defence — "Score where I am" button. `codemagic.yaml` with two workflows (mac_mini_m2 for iOS, linux_x2 for Android) auto-publishing to TestFlight + Play Console internal track.
- **13.3 — Native-launch prep** (`a081090`): `mobile/STORE_LISTINGS.md` (paste-ready App Store + Play Store copy including descriptions, keywords, age rating, Data Safety form answers), `mobile/APPLE_REVIEW_NOTES.md` (Section 4.2 review-notes copy + escalation script if Apple rejects), `mobile/PRIVACY_POLICY.md` (GDPR-compliant draft for hosting at `/privacy`). Asset pipeline scaffolded: SVG sources in `mobile/assets/` + `@capacitor/assets` integration. README + CLAUDE.md updated to document the mobile workflow; SUBPROCESSORS.md adds api.postcodes.io, Codemagic, Apple App Store, Google Play as sub-processors #4-7.
- **13.4 — Asset pipeline verified + release checklist + privacy.html + launch blog draft** (`3a45e1c`): renamed `icon-source.svg` → `logo.svg` to match `@capacitor/assets` v3 conventions; cleaned XML comments (no `--` inside `<!-- -->` blocks). Verified 136 Android variants + 7 PWA icons generated from 5 SVG sources. Removed obsolete Playwright SVG→PNG step (capacitor-assets accepts SVG directly). `mobile/RELEASE_CHECKLIST.md` (9-step pre-release runbook), `mobile/LAUNCH_BLOG_POST.md` (announcement post draft + social excerpts + press hooks), `privacy.html` (live page for `/privacy` URL referenced in store listings). `codemagic.yaml` adds `build:assets` step. ROADMAP.md flips "native iOS/Android distribution" from open to in-flight.
- **13.5 — Deep-link stubs + outreach artefacts** (`d0bfcef`): `.well-known/apple-app-site-association` (iOS Universal Links manifest, TEAMID placeholder), `.well-known/assetlinks.json` (Android App Links, SHA-256 placeholder). `mobile/DEEP_LINKING.md` setup guide (where to find Team ID, how to extract keystore fingerprint, validation tools). OUTREACH_LOG.md gains the privacy URL + TBD entries for the iOS/Android apps.
- **13.7 — Android off Codemagic** (post-merge correction): user clarified that Noor's Android binary was built locally via Android Studio, not via Codemagic — only iOS went through Codemagic. Mirroring that pattern: dropped `android-workflow` from `codemagic.yaml` (iOS-only now), added `mobile/ANDROID_BUILD.md` documenting the Android Studio + gradle local build process, updated `CODEMAGIC_SETUP.md` and `RELEASE_CHECKLIST.md` to reflect the dual-path build (iOS cloud, Android local). Saves cloud-Linux build minutes; faster Android feedback loop on Windows. The Capacitor-generated `mobile/android/` project itself is unchanged — only the CI strategy differs.
- **13.8 — CLI release pipeline (Makefile + fastlane)**: three-layer CLI ergonomics on top of the deploy/build commands. Layer 1: `Makefile` at repo root with one-word targets for every common op (`make help` lists them all). Layer 2: `package.json` npm-script aliases for the most common ops (work without GNU Make installed). Layer 3: `mobile/fastlane/` with Fastfile (5 Android lanes + 3 iOS lanes), Appfile, Gemfile (pins fastlane ~> 2.222), and ready-to-paste store listing metadata for both stores in `metadata/{android,ios}/en-GB/`. Bug fix in `mobile/.gitignore`: anchored `ios/` and `android/` patterns with leading `/` so `mobile/fastlane/metadata/{android,ios}/` weren't accidentally ignored.
- **13.8.1 — fastlane verified working** (post-merge): user successfully installed Ruby 3.3 + bundler + fastlane via `bundle install` on Windows. `bundle exec fastlane lanes` outputs all 8 lanes cleanly. UTF-8 locale env vars (`LANG`, `LC_ALL`) set permanently to suppress fastlane's locale warning; rocket emoji renders correctly which confirms UTF-8 round-trip is working. `mobile/Gemfile.lock` committed (Bundler convention for application-level repos — locks gem versions across machines + Codemagic cloud builds for reproducible installs).
- **13.8.2 — fastlane env vars documented in `.env.example`** (`c3c506e`): names match what `Fastfile` reads: `PLAY_CONSOLE_JSON_KEY`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_FILE_PATH`, optional `ANDROID_AAB_PATH`. Comments point at the exact console pages where each secret is generated, and recommend storing `.p8` / JSON files outside the repo (`~/.secrets/`) so a stray `git add -f` can't leak them.
- **13.8.3 — fix iOS metadata_path + protect README** (`0a26ca3`): two bugs caught on the first iOS lane run. (1) iOS `deliver` expects metadata at `fastlane/metadata/<locale>/` not `fastlane/metadata/ios/<locale>/` — fixed by passing `metadata_path: './fastlane/metadata/ios'` explicitly on every iOS lane (and matching `screenshots_path`). Android `supply` and iOS `deliver` disagree on the platform-subdirectory convention. (2) fastlane silently overwrites `mobile/fastlane/README.md` with its auto-generated lane listing after every run — fixed by setting `FASTLANE_SKIP_DOCS=1` in `.env` and documenting in `.env.example`.
- **13.8.4 — first successful metadata push** (`e3c7780`): confirmed end-to-end metadata push works after the 13.8.3 fixes plus three further small adjustments. (1) Added `precheck_include_in_app_purchases: false` because precheck's IAP scan requires interactive Apple ID login (not API key) — irrelevant for Sky Score (no IAP). (2) Added `mobile/fastlane/metadata/ios/copyright.txt` ("© 2026 Bilal Khizar") — app-level metadata, not locale-scoped. (3) Deployed `privacy.html` to S3 as `privacy/index.html` (extensionless URL pattern, due to the `sky-score-rewrite-index` CloudFront Function that appends `/index.html` to clean URLs) — was missing since Wave 13.4 despite the file existing in the repo. Both fastlane precheck warnings now pass.
- **13.8.5 — App Review Notes auto-pushed via fastlane**: moved the Section 4.2 review-notes copy from `mobile/APPLE_REVIEW_NOTES.md` (manual paste) into `mobile/fastlane/metadata/ios/review_information/notes.txt` (auto-pushed by every `metadata_only` or `submit_for_review` run). `APPLE_REVIEW_NOTES.md` retained as runbook documentation (rejection counter-arguments, "what NOT to include") but flagged as no longer the canonical source. `mobile/RELEASE_CHECKLIST.md` step 8 updated to reflect the auto-push.
- **13.8.6 — Apple Team ID resolved + AASA deployed for Universal Links** (`096c262`): retrieved Apple Team ID (`L3UXT79KFZ`) via Spaceship API (`BundleId#seed_id`) — automatable, not the manual developer.apple.com → Membership Details lookup the docs suggest. Updated `.well-known/apple-app-site-association` to use the real Team ID, deployed to S3 with `Content-Type: application/json`, invalidated CloudFront. Live at `https://skyscore.co.uk/.well-known/apple-app-site-association`. iOS Universal Links infrastructure now active — once Sky Score is installed via TestFlight, tapping any `skyscore.co.uk/*` link on iPhone routes to the app. Android assetlinks.json half still pending the release keystore SHA-256 (waits for first Android Studio build).
- **13.8.7 → 13.8.12 — Codemagic iOS signing arc** (6 commits, 1 working binary): wrestling Codemagic's Personal Account signing model into submission for Sky Score. The story:
  - **13.8.7** (`0a26ca3`): added explicit `keychain initialize` + `app-store-connect fetch-signing-files --create` steps so `xcode-project use-profiles` can find profiles on disk. Build failed.
  - **13.8.8** (`1b2ba87`): removed `integrations.app_store_connect: codemagic_asc` since Personal Accounts don't have named integrations. Yaml validation immediately failed because `publishing.auth: integration` requires the block.
  - **13.8.9** (`5d66ba0`): restored `integrations:` but pointed at the actual key label `"Sky Score Fastlane"` instead of the placeholder `codemagic_asc`. Build still failed identically.
  - **13.8.10** (`d618eff`): switched `publishing` block from `auth: integration` to explicit env vars (`api_key: $APP_STORE_CONNECT_PRIVATE_KEY` etc.) — bypasses the integration name lookup entirely. Build still failed (env vars existed in dashboard but yaml didn't import the group).
  - **13.8.11** (`00a74ab`): single-line fix — added `environment.groups: [asc]` so the workflow imports the dashboard env vars. Build still failed identically because Codemagic's pre-flight signing check runs BEFORE scripts and uses the Apple Developer Portal pool's auto-selected key (Noor's, alphabetically first), not the env vars.
  - **13.8.12** (`69e14e8`): removed the `environment.ios_signing` block entirely to disable pre-flight signing. Signing now happens exclusively in scripts (`keychain initialize` → `app-store-connect fetch-signing-files` with env-var credentials → `keychain add-certificates`). **Build progressed past the signing wall for the first time** — through 8 stages, ~30 seconds in. Confirmed env vars correctly populated by the build log printing `APP_STORE_CONNECT_*` values from the imported `asc` group.
- **13.8.13 — Node version syntax fix** (`755b73e`): build past pre-flight failed at `> n 20.x` with "Unable to install Node version 20.x". Codemagic's `n` version manager rejects `.x` wildcards — must be bare major (`20`) or fully-specified version (`20.10.0`). One-line yaml fix.
- **13.8.14 — Pass `--certificate-key-path` to fetch-signing-files** (`9f597b0`): next-stage failure was "Cannot save Signing Certificates without certificate private key" — Codemagic CLI needs a private key path to either match an existing Distribution cert OR create a new one. Generate fresh RSA-2048 key on the build VM, pass via `--certificate-key-path` to both `fetch-signing-files --create` and `keychain add-certificates`. Caveat: creates a new cert per build, eating Apple's 2-cert team limit. Future: persist key as Codemagic env var for cert reuse.

**Why split from earlier waves**: native binaries have a different release cadence (TestFlight + Play review cycles, ~2–3 days vs minutes for CloudFront). Keeping them in a sibling `mobile/` directory means web deploys stay unaffected and we can iterate on either independently. The web app, the PWA, and both native apps run from the **same `index.html`** — feature-detected via `window.Capacitor.isNativePlatform()` for native-only UI.

**Still required (user-side, not committable)**: ASC API key + Bundle ID registration (done 2026-05-10), App Store Connect "Sky Score" app record creation (done 2026-05-10), real Apple Team ID + keystore fingerprint to replace the `.well-known/` placeholders, first iOS Codemagic build trigger, first iOS screenshots manually uploaded to ASC, first iOS submit_for_review, first Android Studio local build + Play Console listing.

### Wave 12.10 — 2026-05-08 (persona rename: `downsizer` → `laterlife`)

**Breaking API change.** The `persona` enum value `downsizer` is removed; the equivalent persona is now `laterlife` with identical weights (quiet 0.40 / afford 0.15 / growth 0.10 / live 0.35). User-facing label changes from "Downsizer" to "Later life".

**Why:** the term "downsizer" reads as faintly diminishing of older buyers when the persona is really about prioritising quiet and healthcare access, not about reducing one's life. "Later life" is the framing used in BBC/healthcare/policy contexts and matches the persona's actual function.

**Customer impact:** zero paying B2B customers at time of change, so the breaking shape is acceptable without a `/v2` path bump. Anyone passing `?persona=downsizer` will now receive a normal "invalid persona" 400 response. The free-tier demo key holders (one active, ~75 calls historical) will not have hit this code path.

**Files touched:** `backend/lambdas/score/app.py` (key + comment), `backend/tests/test_score.py` (fixture + new regression test asserting `downsizer` is gone), `index.html` (persona definition + label), `score-demo/index.html` (dropdown + label map), `score-demo/openapi.yaml` (enum), `METHODOLOGY.md` (persona table — also expanded from 5 to the actual 8 entries; the table had drifted away from `app.py` in an earlier wave), `PROJECT_DOCUMENTATION.md` (persona list).

### Wave 12.8 + 12.9 — 2026-05-08 (I-N5 closure: API URL drift defence + extraction)

Two-half close on the long-running I-N5 audit item (API base URL duplicated across files).

- **12.8 (defensive half):** added step 4d to `/preflight` — greps every HTML/JS/test file for `execute-api` hosts and fails the build if more than one distinct host appears. Catches drift at commit time before it ships, regardless of why the URLs diverged (manual edit, partial deploy, stale clone).
- **12.9 (offensive half):** extracted the URL to `js/api-base.js` — a 1-line classic script that sets `window.API_BASE`. The 3 browser pages (`index.html`, `score-demo/index.html`, `score-demo/status.html`) now load it via `<script src>` and pull the value from `window.API_BASE`. The 4 hardcoded constants collapsed to 2 (one in the shared script, one in `tests/api.test.mjs` which can't read `window`); the test duplicate stays guarded by the 12.8 drift check. Deploy commands in `CLAUDE.md` updated; `js/api-base.js` joins the S3 frontend bundle.

Net: rotating the API host now requires editing 2 files instead of 4, and the drift check is a hard guarantee they stay aligned. The prior "keep in sync with X, Y, Z" comments are now redundant and were trimmed.

### Wave 12.6 + 12.7 closure — 2026-05-07 late night (analytics gap + funnel events + UTM convention)

- **12.6:** added missing GoatCounter tracker to `score-demo/index.html` (the API browser demo). CSP allowlist had it, but the script tag was never added — the most B2B-relevant page wasn't being counted.
- **12.7:** wired 8 funnel events (`api-demo-run/error`, `signup-attempted/issued`, `api-{methodology,licensing,demo,spec}-click`) for B2B conversion measurement. UTM convention documented in `OUTREACH_DRAFTS.md` — per-target slug table for cold-email attribution.

### Wave 12.5 closure — 2026-05-07 late night (borough label contrast)

User flagged that clicking a borough made its name unreadable (label and fill both #141414). Switched borough labels to dark fill + white stroke halo via `paint-order: stroke` so they read on any background — same trick used for airport/heliport codes earlier.

### Wave 12.4 closure — 2026-05-07 late night (in-map layer captions removed, legend group titles beefed up)

User flagged the in-map SVG captions (DEFRA ROAD NOISE BY BOROUGH etc.) overlapped the LONDON/NYC city-selector buttons in the top-left. Removed them entirely (the bottom-left HTML legend already handles attribution per toggled layer) and bumped the legend group titles from 8px mid-grey to 10px bold dark with source prefixes (DEFRA ROAD NOISE / EA FLOOD RISK / BOROUGH AIR QUALITY for London; DOT / FEMA / EPA equivalents for NYC).

### Wave 12.1 + 12.2 + 12.3 closure — 2026-05-07 late night (self-host DEFRA PNG + widen bbox + explainer + legend layout fix)

**Wave 12.3:** added a one-line `max-width: 260px` to `.map-legend` because the in-place explainer text from 12.2 had stretched the legend container across the bottom of the desktop map. Mobile already hides the legend < 768 px.



User reported the contours render with a lag, cut off at edges, and asked whether the visual is real data. All three addressed:

**Wave 12.1 — Self-host the DEFRA WMS PNG.** Measured DEFRA's GeoServer at 8.9 s to render the request. Cached the PNG to `/data/aircraft-noise-london-lden.png`, served from CloudFront edge (86 ms cached, ~100× faster). Added `<link rel="preload" as="image">` so the fetch starts during HTML parse. New `scripts/refresh_aircraft_noise.sh` for the next DEFRA publication round (~2027).

**Wave 12.2 — Widen bbox + in-place explainer.** Bbox now -0.85..0.40 lon, 51.10..51.78 lat — covers the full LHR butterfly contour, LCY approach, and LGW (was missing). Stansted + Luton still excluded (don't reach inhabited Greater London). New PNG at 4096×2228 (~21 m/px). Legend now reads "DEFRA Strategic Noise Map (Round 4, 2022 data), the long-term average aircraft noise around LHR, LCY and LGW — modelled from a year of actual flight tracks, not a live feed."

### Wave 12 closure — 2026-05-07 late evening (DEFRA visibility recovery + a11y + I-N5 + SEO)

**DEFRA visibility recovery:** user reported "I don't see aircraft noise anymore" after the Wave 10 single-fetch refactor. Three combined fixes:
- Raster source 2048 → 4096 px (~12.5 m/px ground resolution)
- Opacity 0.6 → 1.0 (PNG alpha already handles translucency)
- CSS `filter: saturate(1.6) brightness(0.92)` + `mix-blend-mode: multiply`

**Audit residual closures:**
- F-UX-8: `aria-live` status region announces autocomplete suggestion count to SR users
- F-UX-9: Esc dismisses the score-explain tooltip; mobile gets max-width to prevent overflow
- I-N5: API_BASE consolidated within each file; `/preflight` grep-checks for drift
- M-E: status-page CSP intentionally omits Goatcounter (no analytics on uptime page) — documented as won't-fix-by-design

**SEO basics:**
- `/robots.txt`: general crawlers allowed; AI training crawlers (GPTBot, anthropic-ai, ClaudeBot, CCBot) restricted from /data/ + /api/
- `/sitemap.xml`: 6 URLs covering consumer site, /api, score-demo, prototype
- `/api/` JSON-LD: Schema.org SoftwareApplication for Google Rich Results + LLM-driven discovery

### Wave 11 closure — 2026-05-07 late evening (CloudFront security headers + F-Perf-10)

**HSTS + 4 other security headers now live** on `https://skyscore.co.uk` via AWS-managed CloudFront `SecurityHeadersPolicy`. Verified by curl:
```
Strict-Transport-Security: max-age=31536000
X-Frame-Options: SAMEORIGIN
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
X-XSS-Protection: 1; mode=block
```
M-B closed at 1-year HSTS. Permissions-Policy + 2-year preload-eligible HSTS still need a custom CloudFront policy (root-account perms).

**F-Perf-10:** `BOROUGH_EXTRA` (503 lines, London) + `NYC_BOROUGH_EXTRA` (85 lines) extracted from `index.html` to `/data/borough-extra.json`. Lazy-fetched in parallel with geojson load; sidebar rescore on hydration.

- index.html: 7,178 → 6,593 lines, 309 KB → 275 KB (-11%)
- JSON: 28.7 KB, served with 24-hour browser cache
- Initial paint no longer waits for borough-metadata parse; LCP improvement scales with parser-blocked time on slower devices.

### Wave 10 closure — 2026-05-07 late evening (DEFRA fix + a11y + reduced motion + ops docs)

User flagged the DEFRA noise overlay looked "all over the place" — root cause was per-pan WMS re-fetch causing the contour bands to "swim" as each new viewport rendered slightly differently. Fixed by pre-fetching once at a fixed Greater-London bbox (2048 px) and positioning the raster in g-coordinates so D3's zoom transform scales it natively.

Also closed:
- **F-A11y-4 (real bug):** tab panels had `aria-labelledby` self-referencing their own ids — gave each tab button `id="tab-btn-X"` and pointed panels at the buttons.
- **F-UX-11:** `prefers-reduced-motion: reduce` global guard added to all 5 HTML pages.
- **OPERATIONS.md §3.2 + §3.3:** documented HSTS/Permissions-Policy CloudFront setup + CSP report-uri runbook (M-B, M-C, I-A — moved from deferred to one-time admin tasks).

### Wave 7+8+9 closure — 2026-05-07 late evening

Three more focused waves shipped after the main session-close:

**Wave 7 (visual polish, commit `0d634b1`):**
- Per-layer indicator dot colours on `.layer-toggle.active` (matches the layer's actual map colour — paths/aircraft/road/transport/flood/AQ/labels)
- DEFRA caption stagger so road/flood/AQ labels don't overlap when multiple borough overlays toggled together
- Airport-code text gets a white halo via `paint-order: stroke`

**Wave 8 (code quality, commit `f91935d`):**
- `BOROUGH_ALIASES` expanded from 4 to ~25 entries — covers Royal Borough / London Borough / ampersand / common spelling variants postcodes.io and partner address data return
- New end-to-end signup race-recovery test — proves the orphan key is revoked and the secret value is not echoed back to the loser of the race

**Wave 9 (enterprise no-legal items, this commit):**
- `OPERATIONS.md` runbook (production topology, deploys, one-time admin actions, DR, monitoring, debugging, cost profile)
- `SUBPROCESSORS.md` register (3 sub-processors: AWS, Cloudflare, GoatCounter — explicit "tools we don't use" list for procurement)
- `SUPPORT.md` (contact channels, response targets, planned `support@` + `status.skyscore.co.uk`)
- DynamoDB PITR enabled in `template.yaml` for all 3 tables (signups, noise-raster, favourites). **Deploy gated** on one-time IAM policy update at root account — see OPERATIONS.md §3.1.
- `pip-audit` integrated into `/preflight` skill — PyPI Advisory Database vuln scan per Lambda's `requirements.txt`; CVSS ≥ 7.0 blocks commit

### Planned (deferred from 2026-05-07 session)

- See [`AUDIT_REPORT.md`](./AUDIT_REPORT.md#deferred--kept-in-mind-for-future-sessions) for the full deferred list with audit IDs, priorities, and time estimates. Top items:
  - Layer-toggle hover vs active visual differentiation (a11y critical)
  - Heading hierarchy fix in injected sidebar HTML (a11y critical)
  - Touch targets <44px on consumer site (`.layer-toggle` 32px; `.persona-btn` ~25px; `.fav-btn` ~22px)
  - Skip-to-content link
  - CSP `report-uri` endpoint + `img-src` tightening
  - Per-route throttle on `/v1/score` to prevent one tenant starving others
  - hCaptcha on `/v1/signup`
  - HSTS + `Permissions-Policy` via CloudFront response-headers policy
  - DPA + MSA templates (CommonPaper) — needs legal review
  - Privacy notice + sub-processor list + retention policy (`/privacy`, `SUBPROCESSORS.md`, `OPERATIONS.md`)
  - DynamoDB PITR + documented RTO/RPO
  - Status page on `status.skyscore.co.uk` subdomain
  - `pip-audit` integration into `/preflight`
  - Extract inline `BOROUGH_DATA` / `AREA_MAP` from index.html (6.9k lines) to JSON for LCP improvement
  - DEFRA Lden raster data load completion (in flight 2026-05-07; loader at NSPL row ~2.3M of ~2.5M)

### Original [Unreleased] planned items

### Planned
- DEFRA Lden raster data load completion (in flight 2026-05-07; loader at NSPL row ~2.1M of ~2.5M)
- Independent measured-noise validation (gating contractual accuracy claims)
- Per-postcode flood risk component (`flood`)
- Per-postcode air quality component (`airQuality`)
- LSOA-level crime breakdown (`crimeBreakdown`)
- Per-customer API keys + Usage Plans (replaces shared free-tier key)
- Optional `/api` landing page (B2B discovery surface, defer until outreach signals warrant)
- Public methodology change-history page
- ISO 27001 / SOC 2 attestation tracks
- MSA + DPA template (use CommonPaper.com or PandaDoc UK template; do not draft from scratch)
- First commercial contract with a paying integrator
- Pricing tier structure firmed up post first prospect conversation
- Live aircraft feature re-introduction once OpenSky licensing reply lands (Ticket #835285) or an alternative provider (AviationStack / FlightAware) is selected

## [Consumer rebrand + security + audit-driven hardening] 2026-05-07

The longest-running session in the project's history. Two parts:
1. **Morning/afternoon (32 commits, 3 backend deploys, 5 frontend deploys):** removed all AI features from the consumer site, removed OpenSky-backed live-aircraft pending licensing, hardened the signup endpoint, fixed DOM-XSS surfaces, trimmed flight-path polylines to noise-relevant portions, refreshed every relevant doc.
2. **Evening (13 further commits, 4 more backend deploys, 6 more frontend deploys):** ran two rounds of 3-5 parallel audit agents (code, security, frontend visual + a11y, enterprise readiness), closed the highest-leverage agent findings, deployed CSP enforcing on all 5 HTML pages, added `/.well-known/security.txt`, `SECURITY.md` security one-pager, `/api` landing page, `OUTREACH_DRAFTS.md`, `AVIATIONSTACK_SPIKE.md`, `AWS_BILLING_ALARM_SETUP.md`. Then deleted the 5 dormant Bedrock Lambda directories entirely + their IAM grants.

Total: ~45 commits, 7 backend deploys, 11 frontend deploys.

### Added
- **XSS hardening sweep** across the consumer site (commit `2405122`). New `safeUrl()` allow-list for href values from community data; `formatChatReply` (since removed) escapes before markdown to break the OSM → chat injection chain; every API-derived `innerHTML` interpolation in NHS / TfL / sold-prices / autocomplete / borough-postcode renderers wrapped in `escapeHtml`. Closes audit N-Sec-1, N-Sec-2, N-Sec-3.
- **Self-service signup hardening** (commit `a214ba0`). Tag-based IAM scope-down on `apigateway:DELETE` so the signup Lambda can only delete keys it created (closes N-Code-1); per-route APIGW throttle of 1 RPS / 5 burst on `/v1/signup` (closes N-Code-2); CORS lockdown from `*` to a `skyscore.co.uk` allow-list (closes N-Sec-4 partial); orphan-key revoke failures now logged at ERROR level with a `[SIGNUP_ORPHAN_KEY]` prefix for CloudWatch alarming (closes N-Code-7).
- **Tab a11y** (commit `847935c`). Tabs converted from `<div role="tab">` to native `<button>` with Left/Right/Home/End arrow-key navigation and roving tabindex per WAI-ARIA tabs pattern.
- **Prototype mobile touch-target sizing** (commit `2e77bda`). Mobile touch-bar buttons now `min-height: 44px` per WCAG 2.5.8 (was ~22-30 px on smallest breakpoint).
- **SEO + meta tags** on `score-demo/{index,api-docs,status}.html` and `prototype/index.html` (commit `bc4d426`). Canonical, theme-color, OG / Twitter cards, robots. Status page is `noindex`.
- **`live_flights` tuple-return refactor + 9 unit tests** (commit `5418d73`, *later removed*). Replaced function-attribute state pattern with explicit `(payload, error)` tuple; race-safe under concurrent Lambda invocations.
- **Per-secret `AllowedPattern '^.+$'`** in `template.yaml` (commit `aaf192f`). Deploys with empty / missing tokens now fail CloudFormation parameter validation instead of silently propagating empty strings to the Lambda env.
- **DEFRA WCS downloader** (`scripts/download_defra_wcs.py`, commit `7c3ce04`) bypasses the data.gov.uk UI 250 km² area threshold and pulls the full London bbox raster directly from the WCS endpoint.
- **DEFRA loader v2** with below-threshold sentinel (commit `2fc2c0b`). Postcodes inside the bbox but outside the published 40 dB Lden contour now write a 35 dB sentinel rather than falling through to Haversine — fixes suburban Twickenham / Wimbledon / Hampstead being mis-scored as loud. Plus checkpoint-on-every-1000-rows fix for resumability.
- **Flight-paths audit script** (`scripts/audit_flight_paths.py`, commit `d9f33b9`). Samples each `FLIGHT_PATHS` polyline at 50 evenly-spaced points and looks up Lden in the DEFRA GeoTIFF; flags paths that don't track real noise. Output: `FLIGHT_PATHS_AUDIT.md`.
- **Per-route Bedrock throttle** plan documented (made moot by AI removal — see below).

### Changed
- **AI-powered → data-first repositioning** (commit `455af60`). README, ROADMAP, CLAUDE.md updated. The 5 Bedrock Lambdas (`chat`, `multi_agent`, `analyze_image`, `analyze_document`, `report`) reframed as "dormant in the template, kept for potential re-introduction as user-triggered constrained features".
- **`FLIGHT_PATHS` polylines trimmed** to noise-relevant final-approach / initial-departure portions only (commit `abbae36`). Previously extended 30-45 km out to holding fixes at FL120+ where DEFRA shows zero ground noise — visualisation now matches what's actually audible. Per-path mean Lden up across the board (Lambourne 38→43, Biggin 39→45, Dep SE 43→52). Score Lambda's Haversine fallback now also more accurate for outer-London postcodes.
- **DOM XSS chat-reply chain blocked** at the renderer layer — `formatChatReply` now escapes before applying markdown so a successful prompt-injection bypass can't render `<img onerror>` and steal the device token. (Function later removed entirely with the chat panel.)
- **Tab interaction** moves Tab in/out of the tablist in one keystroke instead of cycling through every tab (roving tabindex pattern).
- **Demo regression fixes** (commit `a2b5695`). `score-demo/index.html` persona dropdown caught up with the `192ce18` persona expansion (renter / commuter / downsizer); four `", "` placeholder strings on `score-demo/status.html` and `prototype/index.html` (left over from the dash-strip script) replaced with `Loading…` / `Checking…`.
- **Signup `print()` → `logger`** (commit `a214ba0`) — restores structured-log search across CloudWatch.
- **`live_flights` upstream errors surfaced to UI** (commit `12617e2`, *later moot*). Frontend showed "LIVE AIRCRAFT, DATA UNAVAILABLE" when the proxy returned `available: false`, instead of silently rendering nothing.

### Removed
- **All AI features from the consumer UI** (commit `69905ee`). Chat panel, AI insight auto-summary on postcode views, multi-agent routing, property-photo image analysis, EPC / survey document upload + AI analysis, "Generate AI Report" button. The 5 Bedrock Lambdas remain dormant in `template.yaml` (zero idle cost on on-demand pricing); restoring is "uncomment one frontend block + redeploy". Net `-25 KB` on served HTML, `-535 lines`. Reasoning: methodology defensibility is the B2B story, and AI summaries on top of deterministic scoring add variance B2B audit teams will challenge first; "not fully accurate" is structural not tunable.
- **`live_flights` Lambda + UI end-to-end** (commit `6f6ce7d`). OpenSky's terms require a written agreement for any operational use including consumer surfaces. Lambda code in git history (commit `a214ba0`); UI gated behind `liveLicensed=false` flag in the prototype. Restoration recipe in `LICENSING.md` "Removed sources" + `OPENSKY_LICENSING_EMAIL.md`. Email enquiry sent same day — OpenSky Ticket #835285, awaiting reply.
- **Borough metadata duplication** between chat / multi_agent / score Lambdas → reduced to score-only (the other two are dormant).
- **Pre-existing preflight noise** (commit `70405f8`): 1 ESLint error + 1 HTML-validate error → 0 errors. Aligned Prettier and html-validate void-element style; converted `<div class="site-footer">` to semantic `<footer>` so its `aria-label` is valid; ruff `--fix` cleaned 16 import-order + `datetime.UTC` modernisation issues across all backend Lambdas.

### Security
- **Closed**: N-Sec-1 (OSM DOM XSS), N-Sec-2 (chat-reply DOM XSS), N-Sec-3 (defence-in-depth XSS sweep), N-Sec-4 partial (signup CORS lockdown — full closure pending CAPTCHA), N-Code-1 (signup IAM `apigateway:DELETE` wildcard), N-Code-2 (no per-route throttle on `/v1/signup`), N-Code-5 (signup `print()` vs logger), N-Code-7 (orphan-key revoke alerting), N-Front-1 (persona drift on B2B demo), N-Front-2 (corrupted status placeholders), N-Front-5 (tab a11y), N-Front-6 (first-hint announcement), N-Front-9 (prototype touch targets), N-Front-10 (prototype ticker XSS).
- **Made moot by AI removal**: N-Sec-4 partial (per-route Bedrock throttle), N-Front-3, N-Front-4, N-Front-7, N-Front-8 (all chat/report-modal a11y items).
- **OpenSky licensing**: live aircraft removed from production pending OpenSky's reply (Ticket #835285). Email and FAQ research confirmed: no public commercial-use form exists; the documented commercial path is exactly the email we sent. Sky Score never created an OpenSky account — consciously kept hands clean before the licensing question is settled.

### Decisions
- **AI feature removal** → data-first positioning. Recovery path: re-introduce later as user-triggered constrained "explain in plain English" button (≤5% of the cost, lower hallucination risk) only when consumer feedback warrants it.
- **OpenSky → remove and ask** (option 3 of three considered: contact for licence, replace with paid alternative, or remove). Chase scheduled for 2026-06-04 (4 weeks).
- **Repo migration**: canonical clone now at `%USERPROFILE%\projects\london-flight-path-map`; legacy OneDrive clone retired pending DEFRA-loader completion. OneDrive `.git` corruption risk per global CLAUDE.md.
- **Echo-work discipline** added to global `~/.claude/CLAUDE.md`: after substantive change, propagate to README / ROADMAP / LICENSING / METHODOLOGY / AUDIT_REPORT / OUTREACH_LOG / memory / `.env.example` / tests / AWS surfaces in the same session while context is hot.
- **Demo API key exposure (audit C2)** accepted with rotation discipline rather than building a server-side proxy. Blast radius bounded by 1000 req/month quota; rotation = 5 minutes. Re-evaluate if a paying customer ever depends on the demo working specifically.
- **Dormant Bedrock Lambda directories deleted entirely (2026-05-07 evening)**: revised the prior "keep dormant" decision after the smoke-test caught the routes were still publicly invokable. "Uncomment Events block to re-enable" wasn't materially easier than "git revert + sam deploy", and 5 Lambdas with intact `bedrock:InvokeModel` grants were attack surface for any future SAM template typo. Restoration recipe: git revert this commit + the 2026-05-05 AI-removal commit (commit `69905ee`).

### Evening additions (post-CHANGELOG-write commits)

- **Two rounds of 3-5 parallel audit agents** (code, security, frontend visual + a11y, enterprise readiness). Findings merged in commits `dab713d` (post-audit security fixes), `6bad8ce` (Wave 1: code quality), `a830acb` (Wave 2: visual polish), `b6c7806` (Wave 3: SECURITY.md), `54191df` (Wave 4: a11y criticals).
- **CSP enforcing** on all 5 HTML pages (commit `967f9d1`); was Report-Only earlier in the day. Then `unsafe-eval` dropped (commit `dab713d`) — codebase has no `eval`/`new Function`, so it was free attack-surface widening.
- **`SECURITY.md` security one-pager** (commit `b6c7806`) closes enterprise gap #4 — pre-empts the SOC 2 question by listing controls actually in place + an honest "what we don't have" table.
- **`/api` landing page** at `https://skyscore.co.uk/api/` (commit `88b56a4`) closes enterprise gap #19 (B2B prospects had no buy-path discovery surface). Hero CTA → demo / reference / methodology, "Built for" target-audience cards, indicative pricing tiers, 5-step "Get started" path.
- **`OUTREACH_DRAFTS.md`** (commit `2024147`) — warm-intro DM template + Tier 1 / 2 cold-email templates with per-target tweaks for Landmark / TM Group / OneSearch Direct / Al Rayan / StrideUp / Gatehouse / Nester / Yielders. Subject-line A/B options.
- **`AVIATIONSTACK_SPIKE.md`** (commit `2024147`) — fallback live-aircraft provider reference; ~3-hour swap if OpenSky says no.
- **`AWS_BILLING_ALARM_SETUP.md`** (commit `445c59d`) — one-time admin runbook for $20 USD billing alarm; would have caught today's "AI Lambda routes left open" defect within hours.
- **6 new signup tests** (commit `2024147`): CORS allow-list (echoed origin / hostile origin / no-origin / lowercase header) + `_safe_revoke_orphan_key` prefix guard (refuses non-prefix names; deletes legitimate prefix). Backend tests 61 → 67 then back to 60 after dormant-Lambda test classes deleted.
- **Visual polish on map**: road overlay `mix-blend-mode: multiply` so it tints aircraft raster instead of covering it; legend "LCY/OTHER" → "LCY PATHS"; flight-path strokes 1/1.5px @ 0.5 → 1.5/2.25px @ 0.7; heliport colour orange → violet (was identical to LHR orange); animated dot halo for visibility over noise rasters.
- **Search input** now implements the WAI-ARIA combobox pattern (`role="combobox"`, `aria-expanded`, `aria-controls`, `aria-autocomplete`, `aria-activedescendant`); each `.autocomplete-item` is a `role="option"` with stable id + `aria-selected`; new `closeAcDropdown()` helper centralises 5 dismiss paths so screen readers stay in sync.
- **ADDITIONAL INSIGHTS metric cards** converted from `<div onclick>` to native `<button>` with `aria-expanded` / `aria-controls`; toggle handler synchronises the ARIA state.
- **Dropped 5 dormant Bedrock Lambda directories + their IAM grants** (commit `6bad8ce`). Net ~800 LOC removed from backend; 5 fewer execution roles with `bedrock:InvokeModel` permissions.
- **`live_flights` Lambda removed** earlier in the day (commit `6f6ce7d`); the `liveLicensed=false` gate in `prototype/index.html` strengthened to `throw` on flag flip with a message pointing to `OPENSKY_LICENSING_EMAIL.md` (commit `6bad8ce`).
- **Enterprise audit doc gap fix**: METHODOLOGY §15 said "AWS is the sole sub-processor" but LICENSING.md listed Cloudflare. Reconciled (commit `6bad8ce`).
- **OpenSky licensing enquiry sent** to `contact@opensky-network.org` — Ticket #835285 acknowledged via auto-reply; chase 2026-06-04.

## [3.1], 2026-05-05

### Added
- **NYC ZIP centroids**, ~110 NYC ZIPs now have static centroid lat/lon, enabling the v3.0 per-postcode Haversine layer for NYC postcodes (previously borough-aggregate only). Within-borough variation now works for NYC (e.g. 11201 DUMBO returns quiet=8.0; 11375 Forest Hills returns quiet=2.0 under JFK / LGA traffic).
- **DEFRA raster scaffold**, DynamoDB table `london-flight-map-noise-raster` deployed with IAM read access from the score Lambda. Resolution chain extended: `raster → postcode (Haversine) → borough`. New `context.quietResolution` enum value `'raster'`. Lambda is forward-compatible: empty table falls back transparently to v3.0 Haversine; populating the table silently upgrades to gold-standard precision.
- **`scripts/load_defra_raster.py`**, runbook + code template for the one-shot batch that downloads the DEFRA GeoTIFF, samples at every UK postcode centroid, and writes to DynamoDB.
- **`?include=` query parameter** on `/v1/score`, selective response shape for integrators who only want specific fields.
- **`plannedComponents` field** on `/v1/score` responses, visible roadmap of components on the development plan (`flood`, `airQuality`, `epcDistribution`, `crimeBreakdown`).
- **Public status page** at `/score-demo/status.html`, live endpoint health checks, methodology version, region, SLA reference.
- **Public `CHANGELOG.md`** at repo root (this file).

## [3.0], 2026-05-05

### Added
- **Per-postcode Haversine quiet scoring**, when the API receives a UK postcode (resolved to lat/lon via postcodes.io), the Quiet score is computed at postcode resolution using Haversine distance to airports and flight-path geometry. Same algorithm as the consumer-site neighbourhood scoring (`calcScores()` in `index.html`); ported to the Lambda.
- 5 London airports tracked (LHR, LGW, LCY, STN, LTN), 4 NYC airports (JFK, LGA, EWR, TEB).
- 12 London flight-path corridors (Lambourne / Biggin / Ockham / Bovingdon stacks; LHR departures; LCY / LGW / LTN approaches), 8 NYC corridors.
- New `context.quietResolution` field (`'postcode' | 'borough'`) reports which tier produced the response.

### Changed
- Hackney N1 7SX `quiet` updates from 10.0 (borough-aggregate "low") to 4.0 (under Lambourne Stack, the LHR east-London arrival corridor).
- Wandsworth SW11 1AA `quiet` updates from 5.0 (borough-aggregate "moderate") to 7.0 (south of major LHR corridors).
- Hounslow TW3 4DX `quiet` updates from 0.0 to 2.0 (still severe, postcode under approach corridor).

### Removed
- Borough Lden band as the default quiet source (still available as fallback when postcode lat/lon unavailable). The borough Lden remains visible in `context.noiseImpactBand` for transparency.

## [2.1], 2026-05-05

### Added
- New benchmark anchors in methodology: HM Land Registry House Price Index (Affordability + Growth), EU Environmental Noise Directive 2002/49/EC (the regulatory framework DEFRA implements for Quiet), Care Quality Commission (roadmap anchor for Healthcare in v3.0+), English Indices of Deprivation (alignment reference for Liveability).

### Changed
- Audit-protection edits across §4.4 (Schools, Crime, Healthcare), §5.2 (Personas), §11 (Editorial), §14 (Comparison): softened Ofsted distribution percentages, clarified crime-rate denominator, removed specific Climate X funding figure, softened Rightmove citation, replaced generic reference URLs with stable government collection pages.

## [2.0], 2026-05-05

### Added
- **OGL attribution** in every data-source response (epc, sold_prices, transport, nhs).
- **`/v1/score/batch`** endpoint, bulk scoring up to 100 queries per call; per-row failure tolerance.
- **`/v1/regions`** endpoint, discovery for supported cities, boroughs, postcode formats.
- **OpenAPI 3.0 spec** at `/score-demo/openapi.yaml`.
- **Interactive Swagger UI** at `/score-demo/api-docs.html`.
- **`sourceBreakdown` field** in score responses, per-component data lineage.
- **Methodology v2.0**, every numeric threshold and weight anchored to a published source or explicitly-acknowledged editorial decision.
- **NYC borough lookup** (`?city=nyc&borough=Manhattan`).
- **NYC ZIP detection** (~182 ZIPs static-mapped; auto-detect in `?postcode=`).
- **postcodes.io in-memory LRU cache** for repeat lookups within a Lambda container.
- **Per-resource CORS** open to `*` for the score endpoints.

## [1.0], 2026-05-05

### Added
- Initial **`/v1/score`** B2B API endpoint.
- **API key auth** via API Gateway Usage Plan (1,000 req/month free tier, 5/sec burst, 2/sec sustained).
- **B2B browser demo** at `/score-demo/index.html`.
- **Public methodology document** (`METHODOLOGY.md` v1.0).

## [0.9], 2026-04-XX

### Added (consumer site, pre-API)
- Sky Score consumer site (London + NYC) at `https://skyscore.co.uk/`.
- Sky Score Radar 3D prototype at `/prototype/`.
- Amazon Nova hackathon submission.
