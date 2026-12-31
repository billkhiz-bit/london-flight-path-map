# Sky Score Outreach Log

> Track every B2B contact, channel, response, and next action across the outreach pipeline. Update on every reply, every send, and every conversation. Future-self uses this to remember where each conversation stands.

**Outreach pipeline reference:** see [`ROADMAP.md`](./ROADMAP.md) §"Outreach pipeline" for tier definitions and approach principles. Cold-email templates live in [`OUTREACH_DRAFTS.md`](./OUTREACH_DRAFTS.md) — use the **pilot-first variants (2026-07-24)** ahead of the May-era soft-ask ones. The pilot one-pager + LOI template live on the Desktop (outside this public repo).

**Status legend:**
- 🟢 Active conversation
- 🟡 Awaiting reply
- 🟠 Stalled (no reply >14 days)
- 🔴 Closed, not interested
- ⚪ Closed, out of scope / wrong person
- 🔵 Customer (signed)

---

## Personal contacts, unrecorded until now

Warm contacts made in person that have no row anywhere else. This section exists
because the Build Night 1 entry below already records the same failure once -
*"Not captured (recover before the trail cools): the names/companies of the 6
LinkedIn connections"* - and an unwritten contact decays exactly the way the
Landmark director / Bold Legal route did.

| Date | Contact | Channel | Status | Notes / Next action |
|---|---|---|---|---|
| 2026-08-27 | A contact met in person (name in Bill's tracker, not here: this repo is public) | In person; email address now held | 🟢 Re-opened, ours to send | Bumped into him again. He **apologised for not seeing the earlier message**, said Bill is **free to message him again**, and **gave his email**. So the earlier silence was not a decline: a stalled thread has been explicitly reopened by the other side, which is the warmest state in this file short of a signed customer. **Blocked only on facts that were never written down** - who he is, which organisation, and what the original message asked. Nothing in this repo, in the `~/.claude` memory directory, or under `OneDrive/Desktop` names him (searched 2026-08-28). **Next action: Bill supplies those three, then draft and send within 48h** - the cadence note below is explicit that in-person contacts are warmest immediately. |

---

## Tier 1, Property data aggregators

One deal puts Sky Score into thousands of conveyancing searches. Long sales cycles (3-9 months). Approach: LinkedIn → cold email; reference Riskview / Plansearch noise gap.

**Target priority (by fit, 2026-05-21):** 1) Landmark, 2) Groundsure, 3) Dye & Durham/FCI/SearchFlow, 4) TM Group — all "license Sky Score as a wholesale layer they resell into searches". Climate X = complementary partner, not a sale. Halal home-finance (Tier 2) = uniquely-aligned but a *consume-not-resell* sale (smaller). Sprift/Hometrack = competitor-leaning, deprioritise. See [[project_b2b_outreach_state]]. **Order since 2026-12-29:** Moverly, Groundsure, Landmark, then InfoTrack and TM Group, with why in OUTREACH_TARGETS "The home-buying reform and noise".

| Date | Contact | Company | Role | Channel | Status | Notes / Next action |
|---|---|---|---|---|---|---|
| 2026-05-21 | **A divisional director** (name in Bill's tracker, not here) | Landmark Information Group | Data Partnerships | **In person: Bold Legal Group Conf, 17 Jun** (he's a panellist) · LinkedIn · form fallback | 🟡 Draft ready | Best route is in-person at Bold Legal soirée 17 Jun, or LinkedIn-connect referencing it. Draft below (Riskview noise-gap, licensing pitch). No public email. |
| 2026-05-21 | TBC (Data Partnerships / Product) | Groundsure | Data Partnerships | Form · 01273 257755 · LinkedIn for named contact | 🟡 To draft | Cleanest product fit — env-search authority already shipping a ClimateIndex product; noise slots into report suite. |
| 2026-05-21 | TBC (BD / Insight & Data team) | Dye & Durham / FCI / SearchFlow | Data Partnerships | `FCI-Admin@dyedurham.com` (alias) · `dyedurham.co.uk/contact` · LinkedIn | 🟡 To draft | Biggest distribution (SearchFlow = #1 conveyancing search, 1M+/yr). FCI = their env-reports arm. |
| 2026-05-21 | TBC (Data Partnerships) | TM Group | Data Partnerships | Form (`helpdesk@` weak) · LinkedIn | 🟡 Draft ready | Draft below. Conveyancing search leader. |
| 2026-05-21 | The CEO and COO (names in Bill's tracker, not here) | Climate X | Founder / Product | `enquiries@climate-x.com` · LinkedIn founder-direct | 🟡 Draft ready | Draft below. **Partner, not sale** — complementary (flood/climate vs noise). |
| 2026-11-18 | Customer success team | Sprift | Noise and air data for its property reports | Email | 🟠 **SENT 2026-11-18**; automatic receipt the same minute, no person has replied (checked 2026-12-29) | A follow-up drafted 23 Nov is unsent and still says Sky Score: change the name and the link before it goes. Never send Sprift a first email again |

---

## Tier 2, Islamic finance providers

Aligned-incentive, smaller teams, mission-driven. Approach: LinkedIn (founder-direct for StrideUp / Nester / Yielders); aligned-values angle.

| Date | Contact | Company | Role | Channel | Status | Notes / Next action |
|---|---|---|---|---|---|---|
| _none yet_ | | | | | | |

**Target list (priority):**
- Al Rayan Bank, Head of Mortgages, Head of Risk
- StrideUp, Founder direct
- Gatehouse Bank, Head of Home Finance
- Nester, Founder
- Yielders, Founder

---

## Tier 3, Direct enterprise / aligned segments

B2R operators, conveyancers, surveyors, public bodies. Approach: warm intros only; leverage existing network.

| Date | Contact | Company | Role | Channel | Status | Notes / Next action |
|---|---|---|---|---|---|---|
| _none yet_ | | | | | | |

---

## Vendor / data licensing

Not customer outreach — enquiries to data providers about licensing terms. Track here so we don't lose ticket numbers or forget to chase.

| Date | Contact | Company | Topic | Channel | Status | Notes / Next action |
|---|---|---|---|---|---|---|
| 2026-05-07 | `contact@opensky-network.org` | OpenSky Network | Licensing for live aircraft positions on consumer surface | Email (Ticket #835285) | 🟡 Awaiting reply | Auto-responder received same day. Volunteer non-profit, slow / possibly silent. Chase if no human reply by 2026-06-04 (4 weeks). Draft + ticket info in `OPENSKY_LICENSING_EMAIL.md`. Live-flights feature already removed in commit `6f6ce7d` pending reply. |
| 2026-09-26 | A user near Norwich (name and address in Bill's tracker, not here: this repo is public) | - | SUPPORT, not licensing: "The closest airport is Norwich airport, not Heathrow." Real defect: an uncovered postcode was analysed against the city on screen (reproduced: NR2 1NE told "Nearest airport: Stansted", "low aircraft noise") | Email to support | ✅ **Replied 2026-09-26** ("in the middle of fixing it") | Fix + gate `tests/outside-coverage.mjs` on `ship-v54-and-defra-layer`; also fixed "St. Helens". He may reply asking to hear when Norwich is covered - Norwich is not on EXPANSION.md, promise no date. |
| 2026-09-26 | CAA ERCD + Heathrow noise team (addresses to confirm) | Civil Aviation Authority / Heathrow Airport | 2024 Lden, Lnight and N65/N60 contours as GIS files + reuse licence (ROADMAP option C; unlocks a normal-year aircraft layer AND the N65 "how often" metric) | Email | 📝 **Drafted, not sent** | Draft at `OneDrive/Desktop/caa-ercd-data-request-2026-09-26.txt`. Quotes the measured understatement (Heathrow 55 dB Lden 148.4 km² in 2024 vs DEFRA 2021's 75.6 km²). Product deliberately unnamed pending the rebrand. |
| 2026-09-29 | Earl's Court Society, Environmental Group (published info@ address) | Earl's Court Society | FIRST community outreach. Official air + noise baseline for Earls Court for the Society's Mayor's Air Quality Fund bid (with RBKC and Breathe London). Found via a residents' association message about their air-quality survey; Bill is a resident and filled in the survey | Email + one-page PDF (`OneDrive/Desktop/earls-court-air-and-noise-summary.pdf`) | 🟢 **Call held 2026-10-01 18:00 - went well.** Introduced Bill to Breathe London (next row); invited him to the Society's environmental group meeting, late October | **2026-09-30:** forwarded to the Environment Group lead; the group's contact replied that they work with Breathe London (a node on Warwick Road), want more survey responses, and asked for a call. Bill replied accepting and noted the data is modelled background, complementary to the node. For the call: bid deadline (the Oct DEFRA 2025 roll may land first), permission to share wider, who analyses the survey, a Breathe London intro, "as used by" permission. No pitch, no pricing. Figures: DEFRA PCM 2022 (NO2 ~2.8x WHO; RBKC 5th-highest NO2 of 33) and Round 4 road noise, with a one-line limits note. **On a reply:** ask whether the summary may go to the residents' association and neighbouring societies, and who analyses the survey (OUTREACH_TARGETS L2-L7). Chase gently after ~10 days if silent (their bid timeline is theirs, not ours). **2026-10-01 call:** the group lead is also doing a PhD (subject not yet known - ask; may relate to the survey, OUTREACH_TARGETS L7). Offered help and asked what Bill needs. Next: thank-you email with the refreshed DEFRA 2024 one-pagers (`OneDrive/Desktop/earls-court-air-and-noise-summary-2024.pdf`, NO2 24.0, RBKC now 6th of 33); accept the late-October meeting and ask its date; ask about the PhD and whether the summary may be shared with the residents' associations (L2) and neighbouring societies (L3). "As used by" permission not yet asked. **2026-10-02: the refreshed Earl's Court AND West Kensington 2024 sheets SENT; the group lead replied that he will share them with the Society's group (by bcc, for GDPR) and include Bill.** Still awaited: the late-October meeting date. Sharing beyond the Society (L2/L3) not yet asked. **2026-10-12: ONE FIGURE ON THE SENT SHEETS WAS WRONG.** Checked against DEFRA's live road-noise service at both positions after the grid-reference fix: Earls Court Square (SW5 9HP) printed **54.3 dB**; at ONS's position for the postcode DEFRA gives **71.8** (the point sits on the edge between a busy road and the square). West Kensington station 73.5 -> 72.2. Every NO2 and PM2.5 figure, both headlines, both borough ranks and the other 7 road figures are unchanged, and both moved figures stay above WHO's 53, so no sentence on either sheet changes. The live API serves 71.8 since 12 Oct. **Next (Bill holding it): regenerate both sheets from the live API and send a short correction.** |
| 2026-10-01 | Breathe London team - three members, introduced by email by the Earl's Court Society's environmental group lead (names in Bill's tracker, not here) | Breathe London (GLA) | Network team | Warm email introduction from L1 | 🟢 Introduced, ours to reply | L1 asked them to help Bill use the Breathe London API to show up-to-date sensor data beside the DEFRA figures (his screenshot showed DEFRA 2022; live data is 2024 since that evening). **API data is OGL v3.0** - commercial use allowed with attribution, no implied endorsement (OUTREACH_TARGETS L5). Next: reply-all (thank L1, move them to bcc), apply for the key via the developers form describing BOTH the free map and the business API, offer a short call and a preview before anything goes live. No pitch, no pricing. **2026-10-06: a team member replied - "That looks like an amazing site" - pointing to the key sign-up at breathelondon-communities.org/developers. That is the COMMUNITIES API (Imperial Projects), NOT the GLA's OGL one recorded above: non-commercial only without IPROJ's prior written approval (OUTREACH_TARGETS L5 has both, quoted).** Drafted reply (Bill to send): thank him; ask which network carries the Earl's Court nodes; if the Communities one, ask written approval to show its readings credited "Powered by Breathe London Communities", with a preview first. **2026-10-13: Bill submitted the GLA key request** on breathelondon.org/developers (organisation type Other; the free map AND the paid API described; display only, never scored, no visitor calls the API). Acknowledged: "once reviewed and approved you will be emailed details of your API key". Pending. The Warwick Road question was drafted for the same page's contact form. **2026-10-21: an Imperial team member followed up**, having seen the paid tier: commercial use of "BLC data" is allowed, but Imperial Projects must be told. Checked the same day: none of our readings are BLC (all 116 sensors shown are on the GLA's current Vodafone contract, from Mar 2025; LICENSING's Breathe London row has the detail). Short reply drafted (Bill to send): GLA API under OGL v3.0, credited (paid reports included), current sensors only; offered to let Imperial Projects know if they'd still like. |
| 2026-10-02 | Geovation contact (name in Bill's tracker, not here: this repo is public) | Geovation (Ordnance Survey) | Follow-up video call offered at the 30 Sep data clinic (OUTREACH_TARGETS L8) | Video call | 🟢 **Call held 2026-10-02 - went well. Invited Bill to Geovation's Slack**, which he said he does not offer everyone | His feedback: (1) **narrow to the flight-path niche** - there are several noise checkers already; (2) **Crystal Roof** is the competitor and is part of Geovation, but **our freemium model sets us apart**; (3) contacting community groups is the right move; (4) the browser extension is a decent idea; (5) look at OS's open maps API; (6) the site should make search more obvious and more interactive, with noise charts when you click an area, and **the flight noise shown from the start may confuse people**. Each point is checked against the live site in ROADMAP "Geovation feedback (2026-10-02)". Next: join the Slack, send a thank-you, ask when the next accelerator intake opens. |
| 2026-10-03 | The user near Norwich (the 2026-09-26 row; name in Bill's tracker, not here: this repo is public) | - | His reply to Bill's follow-up with the Norwich scorecard links. Warm. **Would in principle host a roof microphone with API access**, but has no time for it now. **Suggests a light-aircraft-only layer**: piston aircraft burn leaded fuel, he thinks they should not be flown over schools, and he expects it would draw Hacker News and press interest | Email | 🟢 Reply received; a thank-you is ours to send, nothing is being asked of him | Both ideas are parked in ROADMAP ("Parked idea: a community noise-sensor network" and "Parked idea: light aircraft, leaded fuel and schools"). Do NOT chase him to host a sensor: he said why he cannot. Promise no date for Norwich on the map. |
| 2026-10-05 | The user near Norwich (the 2026-09-26 row; name in Bill's tracker, not here: this repo is public) | - | Bill's thank-you to the 3 Oct reply: hopes family matters settle, no need to host a microphone, the light-aircraft idea noted. Worded carefully: most light aircraft do not follow the published routes the map draws, and their real tracks need tracking data Sky Score cannot use yet; what could be shown is airfields with piston aircraft and the schools near them. No date promised for anything | Email | 🟢 Sent; nothing asked of him | Nothing to chase. The light-aircraft idea stays parked in ROADMAP. |
| 2026-10-06 | CAA Aviation Intelligence (published Aviation.Intelligence@ address, from the CAA's UK airport data pages) | UK Civil Aviation Authority | Airport statistics team | Email (draft `OneDrive/Desktop/caa-airport-data-email-2026-10-06.txt`) | 🟡 **SENT 2026-10-06**; auto-reply the same minute: "a reply may take up to 20 working days" (so by ~2026-11-03), and it may be forwarded to the right team. **Decided the same evening: wait.** The auto-reply's other addresses (AvStatsSupplierEnquiry@, PassengerSurveyDataRequest@) are for airports supplying data and for passenger-survey data, not our question; follow up once on this thread if nothing by ~3 Nov | Asked: (1) free display of Table 03 annual aircraft movements per airport, credited; (2) whether the totals may appear in paid firm reports and the API, given their term "No statistical data provided by CAA maybe sold on to a third party"; (3) whether a runway-direction or day/night split exists or can be commissioned. Until they answer, counts go on FREE surfaces only (ROADMAP "how often planes fly"). Separate from the still-unsent noise@ ERCD contour request. **2026-11-24: follow-up SENT** in the same thread from the skyscore address, leading with question 2 (paid reports and the API) and stating our reading that free display with the credit is fine, for them to correct. An 11 Nov chase (free use only) was never sent and was deleted. Next: if no reply by ~22 Dec, one note asking where reuse questions go. |
| 2026-10-07 | Business development contact met at ICE 2026 (name in Bill's tracker, not here: this repo is public) | WorkNest Secure (formerly Bulletproof, Pentest People and Target Defense) | Penetration test QUOTE, not a commitment (memory: pen test deferred until a buyer asks; a price replaces the unverified GBP 3-5k in SECURITY.md) | Met at the expo; follow-up email 1 Oct; call 6 Oct; requirements by email 7 Oct | 🟡 **Requirements SENT 2026-10-07**; awaiting their proposal | Scope sent: the REST API (14 routes, a dedicated test key to be issued) and the static website. Not to test: social engineering, DoS/load, physical, and the third parties we call (postcodes.io, TfL, OpenStreetMap). Asked them to keep `/nhs` and `/transport` light (donated upstreams) and offered a testing window above the route throttles. Asked for: days and price VAT-inclusive, accreditation (e.g. CREST) and a sample report, whether a retest is included, an attestation letter to share with customers, lead time, and a Cyber Essentials price. **Before testing starts:** issue the test key on the free tier (never the shared demo key), and agree the window in writing. Chase once if nothing in ~2 weeks. |
| 2026-10-07 | Sales contact met at the International Cyber Expo (name in Bill's tracker, not here: this repo is public) | Policy Monitor | Compliance platform (scheduled Cyber Essentials-style tasks and evidence); offered a call. NOT a planned purchase: built for teams, and the Cyber Essentials blockers are Bill's own setup (memory: security assurance plan) | Email | 🟢 **Replied 2026-10-07** (a week after his): asked for pricing and whether a one-person plan exists before any call. **They answered 7 Oct**: a Micro plan for under-10 organisations, monthly or annual, plus a dearer tier with vulnerability scanning (figures in Bill's email); offered a walkthrough. **Decline-for-now drafted 8 Oct** | Neither condition met: the annual Micro price is about the Cyber Essentials fee itself, and CE is not under way (its blockers are configuration on Bill's own accounts, which no platform does). The scanning tier repeats the free ZAP baseline. Revisit when CE starts or the team grows. |
| 2026-10-07 | A contact Bill messaged first on LinkedIn (name in Bill's tracker, not here: this repo is public) | Luba Global Ventures LLC (Dammam, Saudi Arabia) | Asked for a startup profile to assess "business, investment, market-entry, partnership or growth opportunities". Checked: NOT an investor - a Saudi business-setup, government-filings and ERP firm (its own site); no investment record found | Email to their info@ address + a LinkedIn note | 🟢 **Profile SENT 2026-10-07; REPLIED 2026-10-08** | Public information only, no funding amount ("open to the right Sharia-compatible equity investor or partner, though not running a formal funding round"). Asked outright whether any fee applies. Expect a pitch for paid Saudi market-entry services; a Saudi entity is not a fit (no Saudi data). Do not pay any fee. **Their reply (8 Oct) confirmed it in writing**: they do not provide or arrange funding or investment; they do company formation, licensing, compliance and market entry; the initial review is free and further services are charged separately. Their site (lubaglobalventures.com, checked 8 Oct) publishes NO pricing, no startup offer and no CR number; services are formation, commercial representation, government filings, vendor registration, ISO certification and their own ERP. Recommendation: take the free review by email only if Bill wants a GCC demand view, stating up front that no paid service follows; otherwise a one-line thanks and close (⚪). **8 Oct: Bill is leaving it unanswered for now** (nothing sent); both drafts are in `OneDrive/Desktop/luba-global-reply-2026-10-08.txt`. If they come back with a call request or a proposal, send the "no paid service" draft then. |
| 2026-10-15 | EASA's ANP team, through the data request form on its "Aircraft Noise and Performance (ANP)" page | European Union Aviation Safety Agency | Access to the ANP database (aircraft noise-power-distance data) to turn tracked flights into N65/N70 per postcode by the standard Doc 29 calculation (ROADMAP "IN PROGRESS: how often planes fly", step 3) | Request form | 🟢 **SENT 2026-10-28; GRANTED 2026-10-29; follow-up answered 2026-11-24** | Draft at `OneDrive/Desktop/easa-anp-data-request-2026-10-15.txt`. Access is for competent authorities, operators, ANSPs and airports under Regulation (EU) 598/2014 Art 7(6), and for others who show a modelling need under Art 7(3): the draft makes that case. Asks whether results derived from it may be published and used in a paid service with attribution. The UK left EASA in 2021, so a refusal is possible; steps 1 and 2 do not depend on it. Product unnamed pending the rebrand. **2026-10-29: database v9 sent, with "We do not see a problem for your method to be in line with paragraph a)"**: whole-fleet N65 per postcode, a paid service included, is within the terms. **2026-11-23: follow-up sent** (are ANP 2.3 + v9 the complete set; a proxy for the 787-10?). **2026-11-24: "You are correct"**: combine ANP 2.3 with the latest EASA release (v9); A220-100, A220-300 and ATR 42 data and an updated substitution table are expected by the end of 2026. Nothing open: re-run N65 when that release lands. |
| 2026-10-16 | Researchers at a university environmental-health centre (names in Bill's tracker, not here: this repo is public) | University of Leicester, Centre for Environmental Health and Sustainability | Aircraft noise and health research; the hook was the CAA's Heathrow contours across years | Email, then a video call | 🟢 **Replied 2026-10-30; CALL HELD 2026-11-24** | Discussed the data and how it could help their research, research grants, and whether the government data may be used commercially (answered from LICENSING.md: the OGL sources yes, with credit; open are the UK AIP routes, the CAA's statistics and adsb.lol's ODbL offer). Both sides agreed to stay in touch. Next: a short thank-you. |
| 2026-11-24 | NATS Aeronautical Information Service (the AIS publications address the UK AIP prints, GEN 3.1 s1.3; the AIP prints none for licensing) | NATS (En Route) plc | Written confirmation that our use of UK AIP data (runway thresholds, glide angles, noise preferential routes and SID coding tables for 15 airports; facts only, credited, not for navigation) is fine for free use, paid reports and the API, or the licence terms if not | Email | 🟢 **ANSWERED 2026-11-25** (09:39): no individual approval ("AIS does not provide approval of individual use cases"), a pointer to their FAQ on using AIS content in your own products, which allows commercial use of content "materially transformed or incorporated into a value-added product or service" and forbids resale "in its original published form"; no API of their own | Required before the first paid product that rests on the routes (LICENSING.md, UK AIP row, which quotes the FAQ). Whether the published rule clears that gate is Bill's call; nothing further to send NATS unless he wants the "usage agreement" the FAQ cites. |

---

## Data scouts and marketplaces (added 2026-10-12)

Passive channels: they match a dataset to buyers. Bill's plan is in OUTREACH_TARGETS "Data buyers, channels
and comparables"; the rule there applies (nothing new starts until one invoice is paid).

| Date | Organisation | Channel | Status | Notes / Next action |
|---|---|---|---|---|
| 2026-10-12 | Neudata (London data scout) | Web form | 🟡 Submitted; free consultation pending | Go for the diagnosis, not the sale; ask first whether any part is paid. Prepare: entity key, coverage (the one sentence), update frequency, history and point-in-time, licensing (LICENSING.md; the UK AIP is the open item), delivery, no personal data |
| 2026-10-12 | Eagle Alpha | Contact message (180 characters, drafted) | ⚪ Drafted, not sent | Their call is free; the "concrete roadmap" after it is their paid product, so do not buy it |

## Local news and listings (added 2026-12-22)

Names, addresses and the wording are in Bill's tracker, not here: this repo is public. One nudge each at most, then stop.

| Date | Who | Channel | Status | Notes / Next action |
|---|---|---|---|---|
| 2026-12-22 | Four local news desks in west and south-west London | Email | 🟡 Awaiting reply | Today's planes overhead by postcode, January to September 2026, for SW6, SW15 and W4, each with a map of its own area; no third-runway routes, no side taken. If one replies after the October planes roll, say which months the email covered and offer the new figures. Nudge w/c 11 January |
| 2026-12-22 | A university's student accommodation office | Email | 🟡 Awaiting reply | Asks to be added to its list of other service providers for students renting privately. Shut until 4 January; nudge w/c 18 January |

## Warm-intro requests

LinkedIn 1st/2nd-degree connections at target companies. Higher-leverage than any cold email.

| Date | Asked | Their connection | Target | Status |
|---|---|---|---|---|
| 2026-09-24 | **Ren AI** (AI introductions service, on trial) | Its own network; introduces directly when it finds a fit | **Heads of data or product at UK mortgage lenders, property portals and conveyancing providers** who buy property data at volume and could run a 90-day pilot against a metric they already track. Brief given: **UK first, firmly** (NYC-only US coverage is too thin for a first pilot); US buyers beyond New York welcome only as **design partners, not pilots**. Pilot described exactly as `pricing.html`: 90 days, GBP 2,500 + VAT (**2026-09-29: Cubitt33 is NOT VAT-registered, so "+ VAT" was wrong - correct the brief with Ren AI to GBP 2,500 flat**), credited in full against a first-year licence, metric agreed day 0, day-45 review, day-90 evidence report. Fit test given: owns a metric, can get an engineer/analyst on the API within weeks, can approve GBP 2,500 without procurement. | 🟡 Awaiting introductions. **Before one lands:** decide whether warm intros go out under "Sky Score" (rebrand decided, see memory `project-rebrand-sky-score`), and check the Desktop one-pager + LOI match the terms above. Log each introduction as its own row in the relevant tier. |

---

## Events (in-person outreach)

In-person beats cold email/form — an event is the "named-person" channel in its strongest form. UK conveyancing/geospatial events cluster the Tier 1 targets. Confirmed 2026:

| Event | Date | Venue | Why / who's there | Action |
|---|---|---|---|---|
| **Bold Legal Group Conveyancing Conference & Soirée** | **Wed 17 Jun 2026** | Regent's University, London | ⭐ **Landmark confirmed** — a Landmark divisional director on a panel. Exhibition + evening soirée (informal networking). Groundsure/TM/FCI orbit this. | Verify ticket price/availability; LinkedIn-connect that director referencing it. **Best in-person route to Tier 1.** |
| **GEO Business 2026** | **3–4 Jun 2026** | ExCeL London | **FREE.** 6,100+ attendees, 110+ exhibitors (OS, Esri; Landmark/Sprift typically present). Location-data focus. | Confirm Bill's 3–4 Jun geospatial application = this; attend. |
| UKREiiF | 19–21 May 2026 | Leeds (Royal Armouries) | 16k+ real-estate/investment/infra + PropTech Hub (Climate X-type crowd). | **Missed for 2026** (ended 21 May). Plan for 2027 (Leeds confirmed). |
| **AI Tinkerers London** | **Mon 22 Sep 2026** | London | Technical demo audience; the retrieval-only `/v1/chat` grounding check | Demo proposal submitted 2026-09-15; rehearsed live 2026-09-17 (found and fixed a third grounding hole). Slot not confirmed at submission. |
| **AI Pilled [operator] #02 / [builder]** | **Tue 23 Sep 2026** (operator, waitlist); builder TBC | London | Builder/operator community; organiser replied 2026-09-17 asking product-or-workflow and inviting Sky Score to the next [builder] event | Replied 2026-09-17: operator = the workflow; accepted [builder] as a second slot for the product. Book the builder date when they answer. |
| **Breathe London Data Visualisation Working Group** | **Thu 8 Oct 2026, 13:00-14:00** | TBC (invite via the Breathe London community team) | Groups decide what goes in their monthly "Breathe data digest" videos; the Earl's Court Society's environmental lead invited Bill to attend on Earl's Court's behalf | **Email to the community-team contact SENT 2026-10-02**, asking to be added to the invite. Listen first; offer the context their sensors lack (street noise, flood, DEFRA background for streets without a sensor). No pitch |
| **LGM #6, London Geo Meetup (geospatial community meetup, Geovation Hub Slack; this row said #4 until the announcement)** | **Wed 14 Oct 2026, 18:00** | Online | Casual geo-stories evening run by a Geovation Hub community member (name in Bill's tracker, not here); found via the Geovation Slack #upcoming_events. Chosen over CopilotKit's Generative UI Night the same evening (an in-person AI-demo crowd, 18:30) as the better fit for a geospatial product and the Geovation relationship | **Speaker slot ACCEPTED 2026-10-06.** The organiser asked for name, title, a 1:1 photo, a talk title and a social blurb (drafts in the title chosen by Bill: "From hackathon to live map: the geo-stories behind Sky Score"; blurb in the third person, with a live demo; "open data" avoided because the UK routes come from the AIP, public but not openly licensed). Stories: the AIP rebuild after the Reddit catch, the flood mosaic stretched 5x, today's Bay Area arrivals. Ask for the first slot if attending Generative UI too. No pitch, no pricing. **ANNOUNCED 2026-10-07 as LGM #6's first speaker** (organiser's posts on Mastodon, Bluesky and LinkedIn the same afternoon, plus a poster; the LGM site updated; RSVP there). Bill to thank the organiser and repost on LinkedIn with his own caption. The published blurb: a live map of flight paths and aircraft noise "for homes across England and the San Francisco Bay Area, built using official public data", with the Reddit flight-path catch and the misplaced flood map as the stories. **"Across England" over-claims** (ten English city regions, about 35% of English and Welsh sales): not worth a correction, but on the night use the one coverage sentence ("97 council areas in 13 UK city regions, plus New York's 5 boroughs and 50 Bay Area cities"; was "ten English city regions" until 13 Oct) and never echo it. **13 Oct: run sheet, backups and a NotebookLM pack on Bill's Desktop; deck v10** |
| **Ihsan Ventures: Pitch.Grow.Connect (Birmingham Tech Week)** | **Tue 20 Oct 2026, 17:00-20:00** | NatWest Accelerator, Birmingham | Pitch PRACTICE plus networking with founders, investors and mentors; a faith-aligned venture studio, so close to the Tier 2 (Islamic home-finance) audience and the Build Night network. GBP 15 ticket; pitch slots by a separate application form. No prize or investment stated; investors not named | **Assessed 2026-10-02: worth applying to pitch.** Low cost, well-matched room, and the West Midlands is on the map with Birmingham Airport's approaches AND departures drawn, so the demo can use a local postcode. Ask for introductions (halal home-finance, proptech pilots), not money. Bill to apply; the form could not be read by script, so its questions are unknown. **APPLIED (~4 Oct) to pitch; Bill connected on LinkedIn with the studio's CEO (name in Bill's tracker) and on 7 Oct a short hello was drafted**: applied, Sky Score in one line, riba-free once, Birmingham's routes on the map so the demo can use a local postcode. No ask about the application. Demo postcode for the night: pick one under the BHX approach and check it on the live front page beforehand |
| **Earl's Court Society environmental group meeting** | **Late Oct 2026** (date TBC) | Earl's Court | Bill invited by the group lead on the 1 Oct call | Ask the date; offer street-level figures for the survey's streets; the natural moment for the "as used by" ask |

Recurring conveyancing circuit (search providers exhibit through the year, track for autumn): Modern Law Conveyancing Conference, Society of Licensed Conveyancers conference, Conveyancing Foundation events, Today's Conveyancer events.

### Attended

| Event | Date | Outcome | Follow-up |
|---|---|---|---|
| **Build Night 1** | **Thu 30 Jul 2026** | Demo'd Sky Score in person to several attendees; feedback positive; live site visits landed during/after the demo. **6 LinkedIn connections made.** Name + `skyscore.co.uk` written on the organisers' support sheet. | Organisers offered **funding / networks support via their partners**, routed through a Google Sheet. **Sheet completed by Bill 2026-07-31.** Now awaiting partner intros — no action owed by us. |

| **AI Demo Nights London #12** | **applied; outcome 2026-08-26** | London | AI/demo audience; the organiser (contact in Bill's tracker, not here: this repo is public) | **NOT SELECTED, but top 10 of applications against 6 spots.** Organiser: *"It was a very close decision. Please apply again for the next event because I'd genuinely love to see how the project develops."* **This is a WARM contact who has explicitly invited follow-up** — the rename gate applies to cold channels only, so nothing blocks replying. **Next action: reply thanking him, ask when #13 opens and how to be notified, and lead with what has changed since applying — methodology v3.9 shipped 2026-08-26 (air quality + flood became scored components, 94 of 99 boroughs measured).** Do not let this decay the way the Landmark director / Bold Legal route did. |

**Build Night 1 detail.** The organisers' ask was: "if you're happy for us to support you with funding/networks via our partners, please fill in this spreadsheet". Sheet columns: name, product, one-liner, URL, solo/team, team members, consent to stay in touch (Y/N), consent to be submitted as a "rocket" to **Collective Continuum** (Y/N). Bill filled it in on 31 Jul; the answers given to the two consent fields were not recorded here.

**Organiser and venue identified 2026-08-04, from their public recap.** Organising body is **Deen Developers**; venue was **Muzz**; **Collective Continuum** is their partner on the series — so the sheet's "rocket" column fed an existing partnership rather than a speculative one.

**Sky Score was named in the public write-up**, one of **15 apps**, and a photo of Bill demoing went on their Instagram. Their description: *"a postcode tool for the air quality and aircraft noise you'd actually be living under, London and New York. someone is going to use this before signing a tenancy."*

Three things worth acting on:

1. **The format is explicitly not a pitch.** In their words: *"You're not allowed to pitch at our hack night. You open the thing and use it in front of everyone, live, and you just hope it loads."* Preparation for the next one is a rehearsed working demo path, not slides — `tests/rehearse.mjs` drives the live site through a postcode list for exactly this and is now tracked rather than throwaway.
2. **Their framing is a renter use-case**, not a buyer one — *"before signing a tenancy"*. The outreach pack currently leads with aggregators and Islamic home-finance (Tier 1/Tier 2). If intros arrive from this network, the `renter` persona is the closer story, and it is the one their audience already articulated back to us unprompted.
3. **The recap credits Sky Score with air quality.** That is a curated borough-level *map layer*, not a score component — `quiet` is aircraft noise only, corrected across README, METHODOLOGY and the OpenAPI spec on 2026-08-04. No need to correct anyone's caption, but **do not let that phrasing migrate into our own copy**, or it becomes the same overstatement class fixed that day.

**Next event:** organisers say "very soon" and to follow them for the announcement. No date yet.

Cohort signal worth keeping: the other rows on that sheet skew **halal fintech** (e.g. TKFL — halal business insurance; Comb — personal finance/wealth management). That maps directly onto **Tier 2 (Islamic finance providers)** in the pipeline above, and Sky Score's affordability model is already riba-free by design (see `METHODOLOGY.md`) — so intros arriving from this network are likelier to be Tier 2 shaped than Tier 1.

**Not captured (recover before the trail cools):** the names/companies of the 6 LinkedIn connections, the organising body, and the venue. LinkedIn's "recently added" list will reconstruct the six. Per the cadence principles below, in-person connections are warmest in the first 48h — a short follow-up message beats a later cold one.

---

## Outreach principles (reminder)

- One email per company, not a template blast, customise the first paragraph.
- Cadence: send → 7-day follow-up → 14-day re-angled follow-up → stop. Three touches max.
- Channels: LinkedIn DM ≥ LinkedIn InMail ≥ email.
- Don't attach files, link to live API + Postman collection + methodology.
- No CTAs that require commitment ("20 minutes to learn", not "20 minutes to discuss a pilot").
- One specific detail in each opener that wouldn't apply to any other recipient.
- Each cold email should reference at least two of: live API URL, Postman collection link, public methodology URL, sample response JSON.

## Live artefacts to reference in outreach

- Live API: `https://2gjfdzg20c.execute-api.eu-west-2.amazonaws.com/prod/v1/score`
- Browser demo: `https://skyscore.co.uk/score-demo/index.html`
- API reference (Swagger): `https://skyscore.co.uk/score-demo/api-docs.html`
- Status page: `https://skyscore.co.uk/score-demo/status.html`
- Methodology: `https://github.com/billkhiz-bit/london-flight-path-map/blob/master/METHODOLOGY.md`
- Public repo: `https://github.com/billkhiz-bit/london-flight-path-map`
- Privacy policy (live page for store-listing forms): `https://skyscore.co.uk/privacy`
- iOS app: LIVE on the GB App Store since June 2026 - <https://apps.apple.com/gb/app/sky-score/id6768118116> (this line said "TBD - pending" for over two months after approval; the listing is an outreach asset, cite it)
- Android app: deliberately unsubmitted - held by the rename decision (see ROADMAP), not by the build

---

## Cold-email drafts

Each email is tailored to the recipient. Customise the bracketed sections (`[name]`, `[specific reference]`) before sending. Aim to find the right person via LinkedIn (1st/2nd connections preferred); avoid `info@` aliases.

### Al Rayan Bank, Head of Mortgages / Head of Risk

> **Subject:** Property data API for Sharia-compliant home purchase plans
>
> Hi [Name],
>
> Your home purchase plans give Al Rayan partial ownership of the property, which means underwriting cares about asset quality more than it would for a conventional loan, where recovery is the only concern.
>
> I'm building Sky Score, a noise + livability data API for UK property. It's halal-finance-aware (no riba assumptions in the affordability model) and methodologically aligned with the English Indices of Deprivation. Live and free at the postcode level: [methodology link] · [browser demo].
>
> Would 20 minutes be useful to learn how your underwriting team thinks about property risk? I'm in early conversations and your input would shape what I build next. Happy to share the API key for your team to test.
>
> Best,
> Bilal
>
> [Sky Score consumer site] · [methodology v3.1]

### StrideUp, Founder direct (Sakeeb Zaman or Hassan Daher)

> **Subject:** Sky Score for halal home buyers
>
> Hi [Name],
>
> I built Sky Score (sky-score data API for UK property, quiet, livability, affordability). Same problem you're working on from a different angle: surfacing what listings sites won't show, so buyers (and the platforms financing them) can make informed calls.
>
> The interesting thing for StrideUp specifically: my methodology is openly halal-aware, the affordability calculation doesn't assume conventional mortgages, and the data refreshes match your refresh cycle (Land Registry HPI, DEFRA noise, postcodes.io). Live API: [link]. Methodology: [link].
>
> Would a 20-min call make sense? Curious how StrideUp customers experience property due-diligence today and where the gaps are.
>
> Best,
> Bilal · [Sky Score]

### Gatehouse Bank, Head of Home Finance

> **Subject:** Property due-diligence data layer for Sharia home finance
>
> Hi [Name],
>
> Sharia home finance customers tend to be more deliberate buyers, research-heavy, willing to pay a slight premium for quality. The data they wish they had ahead of a viewing is, ironically, the data UK listings sites have a structural reason not to show (noise impact, school quality, neighbourhood factors).
>
> Sky Score is a data API for that gap. Postcode-level, methodologically open, OGL-aligned. Free tier live now: [link].
>
> Would 20 minutes be useful to discuss whether this fits inside your home finance application or pre-approval flow? I'm happy to share an API key for your team to evaluate.
>
> Best,
> Bilal

### Landmark Information Group, Data Partnerships / Head of Product

_Final draft, 2026-05-21 (commercial / licensing version — explicit partnership ask). Channel: LinkedIn DM to a named contact preferred; `landmark.co.uk/contact` form as fallback. Replace `[Name]` (or use "Hi Landmark team," on the form)._

> **Subject:** Licensing a noise + livability data layer for Riskview
>
> Hi [Name],
>
> Riskview pulls together flood, ground stability, energy and environmental risk — but there's no integrated **noise** or composite **livability** layer. I'd like to talk about Landmark adding one, supplied by us rather than built in-house.
>
> I've built **Sky Score**, a postcode-level noise + livability API: aircraft + road noise (DEFRA Lden + flight-path geometry) plus a 0–10 composite with component breakdowns — OGL-licensed, with the methodology published in full so it's citable inside a search report. It's live today: a consumer app on the App Store and a documented B2B API.
>
> **The proposition for Landmark:** license Sky Score as a wholesale data layer and resell it inside Riskview / your conveyancing searches — on per-search pricing or a revenue share, whichever fits your model. You get a new search add-on without the build, and we own the data sourcing, refresh and methodology. It's an integration, not a build.
>
> Easy to evaluate before any call:
> - Browser demo, no signup — https://skyscore.co.uk/score-demo/index.html
> - Methodology — https://github.com/billkhiz-bit/london-flight-path-map/blob/master/METHODOLOGY.md
> - OpenAPI / Swagger — https://skyscore.co.uk/score-demo/api-docs.html
>
> Could we set up a short call to scope what a commercial partnership would look like? I'm happy to walk your team through the pricing models and the integration effort, and to issue an API key so you can test live postcodes you know well.
>
> Best,
> Bilal Khizar
> Sky Score · bilalkhizar@skyscore.co.uk · https://skyscore.co.uk

### TM Group, Data Partnerships

> **Subject:** Adding a noise + livability layer to your conveyancing data products
>
> Hi [Name],
>
> Conveyancing search products integrate flood, contamination, energy, and a few specialist risks. Buyers increasingly ask "what's it like to live there?", and that's a different question than "is the title clean?". Sky Score fills that gap with a postcode-level data layer.
>
> Live and free at postcode resolution: [browser demo]. Methodology open: [link]. Aligned with EU Environmental Noise Directive 2002/49/EC and HM Land Registry HPI.
>
> Worth 20 minutes to learn what your team is hearing from the conveyancing side of the market?
>
> Best,
> Bilal

### Climate X, Founder / Product

> **Subject:** Sky Score and Climate X, possible partnership angle
>
> Hi [Name],
>
> Climate X covers physical climate risk for UK property and finance, flood, heat, subsidence. Sky Score covers an adjacent gap: aviation + road noise, livability composite, halal-finance-aware framing. Different domain, similar shape (B2B, OGL-anchored, postcode resolution).
>
> Two possible angles worth a 20-minute call:
> 1. Bundle (your customers ask for noise too, our customers ask for flood, joint sales motion).
> 2. Cross-reference (Sky Score's `plannedComponents` includes flood; we could integrate Climate X data rather than building from scratch).
>
> Live API + methodology open at [links]. No competitive overlap; mostly complementary.
>
> Would a call make sense?
>
> Best,
> Bilal · [Sky Score]

### Generic conveyancer / B2R operator outreach (template)

> **Subject:** Property quality data for [their product]
>
> Hi [Name],
>
> [One-sentence specific observation about their product or recent launch].
>
> I'm building Sky Score, a property data API focused on the things listings sites underweight (aircraft noise, road noise, livability). Postcode-level for UK, free tier live for evaluation.
>
> Would 20 minutes be useful to show you what an integration could look like? Happy to share an API key for your team.
>
> Best,
> Bilal · [browser demo] · [methodology]

---

## Email-cadence quick reference

- **Send 1**: tailored opener, one specific link, 20-min ask
- **Send 2** (7 days): one-line check-in. "Hi [Name], any thoughts on the below? Happy to send the API key for your team to evaluate., Bilal"
- **Send 3** (14 days, different angle): change the hook. Try an industry observation, a recent event, or a different artefact (Postman link instead of methodology link)
- **Stop after 3 touches.** Move on. Track in the table above.

---

## Public-launch drafts (consumer-side publicity)

These are the public-facing launch drafts. Different audience, different tone from the B2B drafts above. The B2B drafts are commercial (sell into a workflow); these are civic / community / tech-audience (build awareness, drive consumer-site traffic, validate demand).

**Status:**

| Channel | Target | Status | Send / launch date |
|---|---|---|---|
| HACAN East | London City aircraft noise charity | 🟡 draft ready | TBC |
| HACAN West (Heathrow) | Heathrow aircraft noise charity | 🟡 draft ready | TBC |
| Twitter/X thread | General public, property buyers | 🟡 draft ready | TBC, pair with HN launch day |
| Hacker News Show HN | Tech audience, hobbyist devs | 🟡 draft ready | TBC, Tue/Wed morning EST |
| Reddit r/dataisbeautiful | Data-viz audience (~1M weekly) | 🟢 **posted 2026-09-25** - [OC] DEFRA aircraft-noise map of London's boroughs; first comment carries sources, tools, the skyscore.co.uk link with a disclosure, and the 2021 COVID-year caveat | 2026-09-25 |
| Reddit r/ClaudeAI weekly "Built with Claude" thread | Builders using Claude | 🟢 **posted 2026-10-08** by Bill in the weekly showcase thread (exact image and wording not recorded here). Prepared for it: a fresh screenshot of the live front page answering TW3 1ES (`OneDrive/Desktop/reddit-claudeai-front-page-2026-10-08.png`), copy with a disclosure that firms and developers pay for reports and the API, and the GitHub repo link. The full-map screenshot beside it was advised against: for the same postcode the map says Heathrow 6.3 km / flight path 0.6 km where the front page says 4.9 km / 0.3 km (open, cause unverified) | 2026-10-08 |
| Reddit r/london | London residents | 🔴 **auto-removed 2026-09-25** under rule 6 (self-promotion: app promotion needs modmail approval in advance, usually denied). Do NOT repost. Optional: modmail asking whether the map alone, with no link, is welcome (draft given to Bill in session) | 2026-09-25 |

**Lesson from the first posts (2026-09-25):** read each subreddit's self-promotion rule BEFORE posting; where in doubt, post the image with no link. r/dataisbeautiful allows [OC] with a disclosure; r/london's bot removes anything app-linked. Drafts and images live on the Desktop (`reddit-*-2026-09-25.*`, `reddit-map-post-copy-paste.txt`). A second image is ready and unposted: the house-price chart (65 of 94 city council areas rose in cash; 29 of them by less than CPIH inflation, July 2026).

### HACAN East, community outreach

> **Subject:** Free postcode-level aircraft noise scoring tool, useful for HACAN East members?
>
> Hi [Name],
>
> I'm a London-based developer and I've built a free public tool that scores any UK postcode for noise exposure (aircraft, road), livability factors (schools, crime, transport, healthcare) and a few other data points. I'm reaching out because HACAN East has been the most credible voice on London City aircraft noise for years, and your members are exactly the people the tool is built for: people deciding where to rent or buy who want to know what they're walking into before they sign.
>
> Some specifics that may matter:
>
> - **Open methodology, not a black box.** Every threshold and weight is anchored to a published source (DEFRA Strategic Noise Mapping, WHO night-noise guidelines, ONS, TfL PTAL). Full document at [methodology link]. Anyone can audit how a score was built.
> - **Free to use.** No sign-up, no paywall, no advertising. The site itself is public. There's a B2B API behind it that I plan to charge for, but the consumer site stays free.
> - **OGL-attributed throughout.** All UK government data is sourced under Open Government Licence v3.0 with attribution.
> - **No commercial agenda toward your membership.** I'm not asking for anything from HACAN East. Just sharing in case you think the tool would be useful for members researching neighbourhoods to move to (or to flag to friends and family who don't know the story behind specific flight paths).
>
> Live tool: [https://skyscore.co.uk/](https://skyscore.co.uk/), try a postcode you know well; the score should match your intuition.
>
> If it's useful for HACAN East to share with members in a newsletter or blog post, I'd be glad to. If not, no follow-up needed, I'd rather not waste your time.
>
> Best,
> Bilal Khizar

### HACAN West (Heathrow), community outreach

> Same opener as HACAN East, replacing "London City aircraft noise" with "Heathrow aircraft noise" and adding a Heathrow-specific data point:
>
> *"Sky Score uses the actual Heathrow flight-path geometry, Lambourne Stack, Biggin Stack, Ockham Stack, etc, when computing per-postcode quiet scores, not just borough-level Lden bands. So the within-Hounslow variation that members already know about (TW1 Twickenham = quiet, TW6 Heathrow village = severe) is reflected in the score."*

### Twitter/X thread, surprising-data launch

7 tweets, posted as a thread. Best paired with HN launch day for maximum convergent traffic.

**Tweet 1, hook:**

> Listings sites have a structural reason not to tell you about aircraft noise.
>
> Within a single London borough, the difference between two postcodes 6 miles apart can be 17 dB, the difference between a peaceful suburb and the inside of a vacuum cleaner.
>
> So I built a free public tool. 🧵

**Tweet 2, the within-borough variation problem:**

> "Hounslow is noisy" is the kind of pub-knowledge that's both true and useless if you're shopping for a flat there.
>
> TW1 (Twickenham) clocks ~62 dB Lden.
> TW6 (Heathrow village) clocks 75+ dB.
>
> A renter walks into one of those, signs a tenancy, and finds out at 6am.

**Tweet 3, Richmond example:**

> Same story in Richmond upon Thames.
>
> Hampton + Teddington (west): 70+ dB.
> Richmond town centre + Sheen (east): ~62 dB.
>
> Listings sites show you "Richmond" + a price. They don't show you the postcode-level Lden differential. Sky Score does.

**Tweet 4, Wandsworth example:**

> Or Wandsworth, usually bracketed as "moderate" (60-65 dB Lden).
>
> Battersea Heliport area: ~68 dB.
> Tooting Bec: ~55 dB.
>
> Same borough. Same average price band. Different sleep quality. Different long-term cardiovascular outcome (WHO 2018).

**Tweet 5, what it actually does:**

> Sky Score takes any UK postcode and returns:
>
> - 0-10 quiet score (DEFRA noise + flight-path geometry)
> - Affordability (cohort price scaling)
> - Growth (HM Land Registry HPI trend)
> - Liveability (schools / crime / transport / healthcare)
>
> Composite + components. NYC ZIPs work too.

**Tweet 6, methodology:**

> Every threshold is anchored to a published source.
>
> DEFRA Lden bands. WHO night-noise guidelines. Ofsted. ONS crime medians. TfL PTAL. Land Registry HPI.
>
> Full methodology at [link]. Anyone can audit how their score was built. No black box.

**Tweet 7, close:**

> Free, public, no sign-up: [https://skyscore.co.uk/](https://skyscore.co.uk/)
>
> If you're a renter or buyer, try the postcode you live in or are about to move to. If the score doesn't match your gut, tell me, that's how it gets better.
>
> /end

### Hacker News, Show HN

> **Title:** Show HN: Sky Score, postcode-level noise + livability scoring for UK and NYC property
>
> **Text body:**
>
> Hi HN,
>
> I built Sky Score because the structural information asymmetry in UK property bothered me. Listings sites earn commission when sales close, so they're not incentivised to surface the things that might cause a buyer to walk away, aircraft noise being the obvious one. So I built the data layer they won't.
>
> What it does: take a postcode from any of 13 UK city-regions (or a NYC ZIP) and return a 0-10 score across five components, Quiet, Affordability, Growth, Liveability and Environment, plus the underlying data lineage. Free consumer site, separate B2B API for integrators.
>
> A few things that might be technically interesting:
>
> - **Per-postcode quiet score.** Most "noise score" tools you've seen use borough-level averages. Within a borough, Lden can vary 10-15 dB. Sky Score uses Haversine distances to actual flight-path geometry (Heathrow stacks, JFK approaches) at the postcode centroid for a much finer signal. Where DEFRA published a contour we serve the measured raster reading instead, and the response says which tier answered in `context.quietResolution`. We publish how wrong the estimate is: mean absolute error 1.879 points against DEFRA over the 35,352 London postcodes where both exist.
> - **Methodology fully published.** Every threshold and weight points back to a public source: DEFRA Lden bands, WHO night-noise guidelines, Ofsted, ONS crime medians, TfL PTAL, Land Registry HPI. The methodology doc has a worked example for SW11 1AA you can reproduce by hand.
> - **OpenAPI 3.0 + Swagger UI.** Real B2B endpoint with API-key auth. Free tier 1000 req/month. Anyone can poke at the schema.
> - **Halal-finance-aware affordability model.** No riba assumptions in the affordability calculation, because some target customers (Sharia-compliant home-finance providers) operate without conventional mortgages.
>
> Stack: vanilla JS + D3 frontend, AWS Lambda + API Gateway + DynamoDB backend (SAM-deployed), Amazon Bedrock for the AI chat / multi-agent property reports. All inputs OGL v3.0 attributed.
>
> Live: [https://skyscore.co.uk/](https://skyscore.co.uk/)
> Methodology: [https://github.com/billkhiz-bit/london-flight-path-map/blob/master/METHODOLOGY.md](https://github.com/billkhiz-bit/london-flight-path-map/blob/master/METHODOLOGY.md)
> API docs: [https://skyscore.co.uk/score-demo/api-docs.html](https://skyscore.co.uk/score-demo/api-docs.html)
>
> Happy to answer technical questions. Strongest feedback I'm looking for: anywhere the score doesn't match your intuition, that's a methodology bug I want to know about.

#### Show HN posting checklist

Before posting, do all of these:

- [ ] Tuesday or Wednesday, between **15:00-17:00 UTC** (10am-noon EST). HN front page is most attainable then; weekends/evenings get drowned by stronger threads.
- [ ] Title under 80 chars. Current draft is 75. ✓
- [ ] No emojis. No "[Show HN]" tag (HN adds it from the URL). Just "Show HN: ".
- [ ] First comment from your own account, posted within 5 minutes of submission, expanding on one technical decision (e.g., "I went vanilla JS instead of React because…").
- [ ] No karma-farming. If it doesn't trend in the first 60 minutes, don't repost, let it die. Reposting burns the only Show HN slot you get.
- [ ] CloudFront caching is warm before posting (hit the URL from 2-3 different IPs ahead of time so the first wave doesn't all get cold edges).
- [ ] Status page (`/score-demo/status.html`) reachable; "live" badge truthful.
- [ ] Twitter thread queued for the same hour to amplify (separate channels, convergent timing).
- [ ] If front-paged: respond to comments within an hour. HN audience punishes silence.
