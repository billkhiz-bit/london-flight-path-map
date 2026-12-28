# Underflight Methodology

> Version 5.7, last updated 2026-10-17.
> Public methodology for the Underflight property scoring system. Maintained alongside the live API at `https://2gjfdzg20c.execute-api.eu-west-2.amazonaws.com/prod/`. This document is the canonical reference for B2B integrations and audit conversations. Every numeric threshold and scoring weight is anchored to a published source, an official government index, or an explicitly-acknowledged editorial decision.

---

## Contents

1. [What Underflight is](#1-what-sky-score-is)
2. [Geographic coverage](#2-geographic-coverage)
3. [Components](#3-components)
4. [Component formulas, anchored values](#4-component-formulas--anchored-values)
   - 4.1 Quiet (with §4.5 per-postcode Haversine)
   - 4.5 Per-postcode quiet, Haversine geometry (v3.0)
5. [Combining the components](#5-combining-the-components)
6. [Worked example](#6-worked-example)
7. [Data sources](#7-data-sources)
8. [Attribution](#8-attribution)
9. [Suitability and intended use](#9-suitability-and-intended-use)
10. [Bias and fairness considerations](#10-bias-and-fairness-considerations)
11. [Editorial choices and why they're not arbitrary](#11-editorial-choices-and-why-theyre-not-arbitrary)
12. [Accuracy and validation](#12-accuracy-and-validation)
13. [Limitations](#13-limitations)
14. [Comparison to alternative tools](#14-comparison-to-alternative-tools)
15. [Personal data and GDPR](#15-personal-data-and-gdpr)
16. [API contract and stability](#16-api-contract-and-stability)
17. [Versioning](#17-versioning)
18. [Provenance and integrity](#18-provenance-and-integrity)
19. [References](#19-references)
20. [Changelog](#20-changelog)

---

## 1. What Underflight is

Underflight is a per-postcode (or per-borough) property quality score from 0 to 10, designed to surface noise, livability, and affordability factors that mainstream UK listings sites have a financial incentive to obscure.

Two surfaces:

- A **consumer site** at `https://underflight.app` that informs renters and buyers.
- A **B2B API** (`/v1/score` for single postcode, `/v1/score/batch` for bulk) intended for property data aggregators, conveyancers, and Sharia-compliant home-finance providers whose customers benefit from accurate due-diligence data.

The score is a transparent, weighted combination of five components, Quiet, Affordability, Growth, Liveability and Environment (added v3.9, 2026-08-26; road noise added to it at v4.0, 2026-08-29). It is not a market valuation, an EPC rating, or a regulatory rating; it is a holistic quality signal designed to *complement* those.

The product exists to address a structural information asymmetry in UK property: estate agents and listings platforms make money when sales close, so they are not incentivised to surface signals that might cause a buyer to walk away. Underflight is positioned as the "ethical alternative" data layer for buyers and the institutions that serve them.

## 2. Geographic coverage

**Currently supported:**
- 33 London boroughs (32 boroughs plus the City of London), UK postcode resolution
- 5 NYC boroughs (Manhattan, Brooklyn, Queens, Bronx, Staten Island), borough-name lookup or 5-digit US ZIP auto-detection (~182 residential ZIPs covered, ~110 with per-ZIP centroid for finer quiet-score precision)
- **13 UK city-regions, 97 boroughs, by postcode or by borough name.** London (33), Greater Manchester (10), West Midlands (7), West Yorkshire (5), South Yorkshire (4), Merseyside (5), Tyne and Wear (5), Bristol (4), Leicester (8), Teesside (5), Cardiff (4), Nottingham (4), Greater Norwich (3, API-only since 2026-09-27: Norwich, Broadland, South Norfolk). The "postcode resolution is London-only, two separate blockers" note that stood here was retired in stages: the `resolve_query()` gate was lifted 2026-08-10, and on **2026-08-12** the last of it went — `city` had still defaulted to `london` because nothing derived it from the resolved LAD, so a postcode-only query for any other city returned "Borough not currently supported in london". Verified live across all 12.

**Sub-borough granularity differs by city, and the consumer-site ranking says
so per city.** London and New York rank *named areas* whose median prices are
indicative and whose crime figure is a relative modifier rather than a measured
rate. The nine UK city-regions rank **481 postcode districts** whose price is
the **median of real HM Land Registry transactions** in that district (built by
`scripts/build_city_neighbourhoods.py`, on **two** floors, either of which omits
the district rather than estimating it: minimum 30 sales, and minimum **50% of
its live postcodes inside the city publishing it**) and which carry **no crime
modifier at all**, because sub-borough crime is not published at that geography.
None of this enters `/v1/score`, which is borough-level for every city.

**Containment is measured, and 18 districts were dropped for it (2026-08-12).**
Transactions are bucketed by the Land Registry **district** field, which is a
local authority, but an entry is published as a **postcode district**, which is
Royal Mail. Those geographies do not nest, and nothing had asked how much of a
postcode district we actually held. WA8 was 4% inside Knowsley and 94% inside
Halton, which Underflight does not cover, so it published a Knowsley median of
£345k — Merseyside's fourth priciest entry, resting on 32 sales — under the
label "Widnes", at a centroid averaged over the whole district and therefore
sitting in Halton. 34 of 501 districts were under 75% contained and 8 under 20%.
Every published district is now **majority inside the city publishing it**, its
`lat/lon` and postcode count are computed over the **covered part only** (which
moved 43 retained markers, Darlington's by 4.4 km), and a district belongs to
exactly one city — WN4 and WN5 had been published twice, WN5 as both
"Pemberton & Orrell" at £165k and "Billinge" at £235k on identical coordinates.

**Since 2026-10-11 London is a generated city too, and its ranking says "best
value" like the other nine.** Its 134 neighbourhoods had been curated by hand:
round prices with no source or vintage (Chelsea read £1.2m against a 2025
Category A median of £1.5m in SW3) and a `crime` modifier from -2 to +1 that no
published source supports, which is also what had kept London's ordering from
being price-led. It now carries 221 postcode districts generated exactly as the
other nine are, labelled with names corroborated against each district's MSOA
names. Only New York's ranking is still curated. (The 0.60 correlation threshold
described below was replaced on 2026-09-09 by a structural rule: a city is
price-led when no neighbourhood carries a sub-borough crime modifier.)

**The neighbourhood ranking is BEST VALUE outside London and New York, and the
site now says so (2026-08-12).** Measured over the rendered ordering, the
correlation between rank position and price is **0.65 to 0.89 for every
generated city** (re-measured 2026-09-03). London was **-0.23** when this was
written on 2026-08-12 and is **+0.55** today; New York is -0.06. The London
move is the `environment` component arriving at v3.9: prime central scores
badly on NO2, so Mayfair and Belgravia fell to the bottom of the ordering.
London remains below the 0.60 disclosure threshold and so still carries no
"best value" note - but it is 0.05 away, and the threshold is re-evaluated on
every render rather than declared per city. The cause
is structural: a generated city's neighbourhood is a postcode district carrying
`crime: 0` - sub-borough crime is not published at that geography - and a
liveability inherited from its borough, so districts within a city differ mainly
by price and aircraft quiet, while affordability is 27% of the balanced score.
No figure is miscomputed; the ordering is exactly what §5.1's weights produce.
What over-claimed was the label, so where price leads the heading reads "best
value" and the note states plainly what the ordering rests on. The threshold is
measured at render time rather than declared per city, so a city that gains a
differentiating input stops being labelled this way without an edit.

**A district's displayed NAME is a label, not a measurement, and it is
corroborated.** 281 of the 481 carry a curated postal-district name; the rest
show the Royal Mail locality most of their transactions use. The outward code
is printed beside every one, so a label can never claim more precision than the
data. Since 2026-08-12 each curated name is asserted against that district's own
**House of Commons Library MSOA name** (v2.1, OGL v3.0) by
`build_city_neighbourhoods.py --check-names`, blocking in preflight: a name no
published source places in the district fails the build. Deriving the name from
the MSOA data outright was tried and rejected on measurement — a district spans
4–13 MSOAs, so the modal name carries only 15–33% of it and names a sub-area.

**Coverage is not uniform, and every response says which inputs it rests on**
via `context.liveResolution`. Greater Manchester's
aircraft bands are **estimated from runway geometry, not sampled from the DEFRA
strategic noise maps** that cover London, and its liveability rests on **all 4**
inputs, and it carries **all 3** environment inputs.

> **Corrected 2026-08-31.** This paragraph said Greater Manchester's liveability
> "rests on 2 of the 4 inputs" and that "road noise, flood risk and air quality
> have no Greater Manchester source and are not published for it". Both were
> true when written and neither has been since **v3.6/v3.7** (transport and
> healthcare, 2026-08-11) and **2026-08-11** (all three environment rasters).
> Verified against `data/borough-extra.json`: every one of the ten boroughs
> carries `crimeRate`, `p8`, `transport`, `healthcare`, `airQualityWhoRatio`,
> `roadNoiseAboveWhoPct` and `floodMediumOrHighPct` — Manchester itself is
> crime 142.7, P8 +0.07, transport `good`, healthcare `good`, air 1.77,
> road 64.7%, flood 0.87%. §7.1, §7.2 and §7.3 of this document already said
> so, so §2 contradicted three later sections. The weight-redistribution
> mechanism it describes is real and still applies where an input IS absent —
> Cardiff has no Progress 8, New York no DEFRA coverage.

**Planned:** Edinburgh, Glasgow and Belfast, then England + Wales.

> **Corrected 2026-08-31.** This line listed Birmingham, Bristol, Leeds,
> Liverpool, Newcastle, Sheffield, Cardiff and Nottingham as planned. All eight
> are live and scoreable, and §2 lists them as supported **61 lines above** — so
> a prospect reading the section top to bottom was told the same eight cities
> were both shipped and forthcoming. Only the three Scottish and Northern Irish
> cities remain, and `EXPANSION.md` records why: the NATION is the unit of work,
> and Scotland changes publisher for five of six components.

**Postcode → borough resolution** uses `postcodes.io` for UK postcodes; NYC ZIPs use a static lookup table baked into the Lambda (sourced from NYC OpenData ZCTA boundaries + USPS). ZIPs without an explicit centroid fall back to the borough-aggregate Lden band for the quiet score; non-NYC US ZIPs (e.g. 90210) return a structured 404 with the supported borough list.

A request for a postcode outside the supported geography returns a 404 with a `supportedBoroughs` list so the caller can fall back gracefully.

## 3. Components

| Component | What it measures | Range |
|---|---|---|
| **Quiet** | **Aircraft noise only** — see the note below | 0-10 (10 = quietest) |
| **Affordability** | Average sold price relative to cohort | 0-10 (10 = cheapest in cohort) |
| **Growth** | Recent price-trend signal | 0-10 (10 = fastest riser, 5 = flat market, 0 = steepest faller) |
| **Liveability** | Schools, crime, transport, healthcare | 0-10 (10 = most liveable) |
| **Environment** | Air quality + road noise + flood risk (v4.0) | 0-10 (10 = cleanest air, quietest roads, lowest flood risk) |

Each component is bounded in 0-10 with floating-point precision internally and one-decimal display precision in the API response.

> **`quiet` measures aircraft noise only. Road noise IS scored, but in
> `environment`, not here.** Corrected 2026-08-04, and corrected again
> 2026-09-07 (audit C8) — the 2026-08-04 correction became the false claim.
>
> The row above once read *"Aviation + road noise impact"*, and `README.md` said
> the same. That was wrong then and the fix stands: `quiet` is aircraft only —
> DEFRA aircraft Lden, distance to airports, flight-path geometry, heliports
> (§4.1, §4.5). A buyer comparing this document against a competitor's
> road-noise product must not read road exposure into the headline component.
>
> **What changed underneath this box:** methodology **v4.0** (2026-08-29) made
> road noise a scored input. `_ENV_WEIGHTS` in `backend/lambdas/score/app.py` is
> `{'airQuality': 0.45, 'roadNoise': 0.35, 'flood': 0.20}`, and `environment`
> carries 0.14 of six personas and 0.18 of `family`/`laterlife`. The quantity
> scored is `roadNoiseAboveWhoPct` — the SHARE of a borough's postcodes over the
> WHO 53 dB Lden road guideline, not a median dB. `/v1/score` says so itself:
> `sourceBreakdown.env` returns *"Air quality (0.45), Road noise (0.35), Flood
> risk (0.20)"*. See §4.7 and the v4.0 entry, which have described it correctly
> throughout.
>
> So this box said "not implemented" for nine days after it was implemented, in
> a document §4.7 of which contradicted it. **A correction written as a dated
> box beside the old text survives the thing it was correcting.**

## 4. Component formulas, anchored values

This section documents every numeric threshold and weight in the scoring engine, with the published source or explicit editorial reasoning.

### 4.1 Quiet, anchored to DEFRA Lden bands and WHO noise guidelines

Quiet is a categorical lookup of the borough's aviation noise impact band:

```
IMPACT_TO_QUIET = {
  'low': 10.0, # Lden < 55 dB
  'low-moderate': 7.5, # Lden 55-60 dB
  'moderate': 5.0, # Lden 60-65 dB
  'moderate-high': 3.0, # Lden 65-70 dB
  'high': 1.5, # Lden 70-75 dB
  'severe': 0.0, # Lden ≥ 75 dB
}
```

**The dB Lden bands are the official thresholds used by the UK Department for Environment, Food and Rural Affairs (DEFRA) in the Strategic Noise Mapping Round 4 (published 2022, data current as of 2021)**, see [Reference 1, §19](#19-references). DEFRA's published reporting bands are 5-dB-wide buckets (55-59, 60-64, 65-69, 70-74, ≥75); we round to whole 5-dB boundaries (55, 60, 65, etc.) for human readability, with no loss of precision since the underlying band assignments match.

**Consumer-site overlay.** The aircraft-noise contour overlay shown on the consumer map at `https://underflight.app/` is a one-shot capture of the same DEFRA Round 4 WMS at a fixed Greater-London bbox (-0.85 to 0.40 lon, 51.10 to 51.78 lat) — covers the full LHR butterfly contour, LCY's eastern approach corridor, and LGW (Gatwick, whose contour reaches Croydon/Sutton/Bromley). Self-hosted on CloudFront for performance (DEFRA's GeoServer takes ~9 s to render the request live; the cached PNG serves in ~86 ms). Refresh procedure when DEFRA publishes Round 5 (~2027): see `OPERATIONS.md` §3.5. Stansted and Luton are excluded — their Lden ≥55 dB contours don't reach inhabited Greater London.

**The overlay's legend is the publisher's own scale (corrected 2026-09-25).** The overlay renders DEFRA's WMS style unchanged: ten 5 dB intervals from 40 dB (<=40 drawn white at 0.5 opacity, which the layer's multiply blend makes invisible, so nine are visible), in teal, green, peach and plum. Until 2026-09-25 the legend beside it showed five bands from 55 dB in a different palette, so the pale green 45-55 dB halo - the largest area on the London map - read as 60-64 dB. The legend now reproduces DEFRA's ColorMap (and, for New York, the BTS layer's own seven bands from 45 dB) and `scripts/check_noise_legend.py` holds it to both the served image and the publishers' live styles. The 55 dB reporting threshold above is unchanged: it governs what is SCORED, while the overlay shows everything DEFRA draws.

Lden is the day-evening-night equivalent sound level, weighted to penalise evening (+5 dB) and night (+10 dB) noise, defined in **EU Environmental Noise Directive 2002/49/EC** (Reference 6), the regulatory framework DEFRA implements. Underflight's quiet score is therefore methodologically anchored to a multi-decade EU regulatory standard, not to a Sky-Score-specific construct.

**The 0-10 score values are calibrated to the WHO Environmental Noise Guidelines (2018)**, see [Reference 2, §19](#19-references), which recommend keeping aviation Lden below 45 dB for residential areas to avoid adverse health effects, and identify 53 dB as the threshold above which annoyance and cardiovascular risk become measurable. Mapping:

| Score | Band | dB Lden | Health context |
|---|---|---|---|
| **10.0** | low | < 55 | **Below DEFRA's 55 dB mapping threshold — unmeasured, not verified quiet.** See the correction below |
| **7.5** | low-moderate | 55-60 | Below DEFRA "significantly affected" threshold; slight annoyance |
| **5.0** | moderate | 60-65 | Sleep disturbance becomes detectable in WHO meta-analyses |
| **3.0** | moderate-high | 65-70 | Significant annoyance; measurable cardiovascular risk increase |
| **1.5** | high | 70-75 | High annoyance; established cardiovascular and sleep effects |
| **0.0** | severe | ≥ 75 | DEFRA "important areas" action threshold; hearing impact possible |

The score values are spaced to reflect the inverse-square-ish relationship between noise dB and health effect, the gap from "moderate-high" (3.0) to "high" (1.5) is half the gap from "low" (10.0) to "low-moderate" (7.5), reflecting that small dB increases at high baselines have outsized health consequences.

> **Correction, 2026-08-03.** The `< 55` row previously read *"Below WHO health-impact threshold;
> not measurably affected"*. That contradicted this very section: WHO's strong recommendation for
> aircraft is **below 45 dB Lden** (verified against the publisher, not taken from this document),
> so a band spanning 45-55 dB is **above** the threshold it claimed to be below.
>
> **The bands themselves are not wrong and no score has changed.** DEFRA publishes strategic noise
> mapping only from 55 dB upward - its own bands, quoted above, begin at 55 - so **the 45-55 dB
> range is not measured by this source at all**. A borough in `low` may sit at 54 dB or at 30 dB;
> neither DEFRA nor Underflight can tell you which, and inventing a boundary at 45 would assert a
> precision the data does not carry.
>
> So `low` means **"below the level at which DEFRA is required to map"**, which is a statement
> about the survey and not about the air. It is kept at 10.0 because the component measures
> aircraft noise *as mapped by DEFRA*, and by that measure these boroughs are at the floor;
> lowering it would replace an unevidenced reassurance with an unevidenced penalty. **13 of the 33
> London boroughs sit in this band.**
>
> Full working: [`BAND_MAPPING_ANALYSIS.md`](./BAND_MAPPING_ANALYSIS.md). Revisit if DEFRA Round 5
> (~2027) maps below 55 dB. **Unverified:** the 53 dB figure cited above is WHO's *road traffic*
> guideline; whether it is also the aircraft annoyance-onset threshold was not established and
> should be checked before it is relied on.

> **Correction to the correction, 2026-08-04. The table above now describes the borough tier
> only.** The 2026-08-03 note generalised one true statement into a false one. "The 45-55 dB range
> is not measured by this source at all" holds for **DEFRA's published borough band assignments**,
> which genuinely do not resolve below 55 — that part stands, and the borough mapping is unchanged.
>
> It does **not** hold for the **raster**. `data/defra_lden_2022.tif` was read directly on
> 2026-08-04: **2,359,172 valid cells spanning 40.0 to 88.9 dB**, and at London's live postcode
> centroids **40.0 to 73.0 dB, median 51.0**. There is no missing 45-55 dB range there —
> **13,166 London postcodes are measured inside it**. Applying this table to those samples put
> **80.4% of every measurement on a flat 10.0**, flattening a ~15 dB spread that is roughly a
> tripling of perceived loudness.
>
> The raster tier therefore no longer uses this table. It uses the continuous v3.6 curve in
> **§4.6**. Two rows here remain unreachable from raster data regardless: nothing in London reaches
> 75 dB, and only four postcodes reach 70.

### 4.2 Affordability, log-scaled against a national price band (v5.0)

Affordability is the borough's average sold price on a **logarithmic** scale between the **5th and 95th percentile** of borough medians across every city sharing its currency, clamped at both ends:

```
afford = clamp( (ln(p95) − ln(price)) / (ln(p95) − ln(p5)), 0, 1 ) × 10
```

For the sterling pool at methodology v5.0 (94 boroughs across 12 city-regions):
- `p5`  = £158,231
- `p95` = £717,369

The borough average values are derived from **HM Land Registry's UK House Price Index (HPI)**, see [Reference 7, §19](#19-references), the official monthly publication of UK property prices. HPI is preferred over raw Price Paid Data here because it controls for compositional changes (mix of property types) and is the standard reference used by mortgage lenders, the Bank of England, and the Office for National Statistics for residential price tracking.

**The pools are per currency, and that is a limit worth stating plainly.** Sterling prices and New York's curated USD medians are never pooled, so the USD band is computed over New York's five boroughs alone — New York being the only city Underflight covers outside the UK. A US score and a UK score are therefore **not** comparable with each other, even though UK scores are now comparable with one another.

#### Why this replaced within-city min-max

Until v5.0 each city was scaled against its own cohort, so the cheapest borough of any city scored 10.0 and the priciest 0.0 whatever the money involved. Measured over the 4,371 cross-city borough pairs in the sterling pool, **1,619 of them were inverted** — a cheaper borough scoring *lower* than a dearer one. The clearest case: Barking and Dagenham published **10.0 at £371,030** while Stockton-on-Tees published **0.0 at £170,923**, a borough 2.2× cheaper reading as the least affordable in the product. A national anchor takes those inversions to **zero**.

Affordability was also the only component not anchored on something external: quiet uses measured DEFRA footprints, liveability uses DfE's 0.0 Progress 8 anchor and crime per 1,000, environment uses WHO 2021 guidelines and the Environment Agency's 10% Medium-or-High cut. "Relative to whichever boroughs happen to share a page" was the exception, and that exception *was* the Barking/Stockton result.

#### Why log, and why percentiles

UK borough medians are strongly right-skewed — £130,271 minimum, £273,480 median, £717,369 at the 95th percentile, £1,250,149 maximum — and a **linear** scale over that range piles boroughs against both rails. Four candidates were measured before choosing:

| Anchor | Cross-city inversions | Mean within-city spread | Cities flattened below 1.0 point | Boroughs pinned at 0 or 10 |
|---|---|---|---|---|
| Within-city min-max (v4.0 and earlier) | **1,619 of 4,371** | 10.0 | 0 | — |
| Linear, p10–p90 | 0 | 2.9 | **4 of 13** | **22 of 99** |
| Linear, p5–p95 | 0 | 2.6 | 4 of 13 | 13 |
| **Log, p5–p95 (chosen)** | 0 | **3.1** | **1 of 13** | 14 |
| Log, min–max | 0 | 2.6 | 1 of 13 | 4 |

Log p5–p95 removes every inversion while keeping the most internal spread of the candidates tested, and it clamps at percentiles so a single outlier cannot set the scale. **Compression inside a narrow cohort is correct, not a defect**: Teesside's five boroughs genuinely sit between £171k and £200k, and this document already accepts that argument in §4.2's cohort note for Leicester, whose cohort was widened because min-max over a narrow cohort *manufactures spread it has not measured*.

The earlier objection to log — *"penalises mid-range too aggressively"* — was recorded when the scale was within-city, where the price range is narrow and log buys little. Across a national range spanning nearly 10×, it is the transform that keeps the mid-range legible rather than the one that crushes it.

**The within-city signal is not lost.** It is published as `context.priceRankInCity` — an explicit rank, cheapest first, with the cohort size beside it — rather than being smuggled into a score that also claims to mean something nationally.

#### What this is not

It is **not** a price-to-earnings ratio, the standard UK affordability measure and the obvious reach. §10 commits publicly that income and wealth distributions of residents are never inputs to any score, and that commitment exists because the customer set includes Sharia-compliant home-finance providers, where indirect discrimination is a live compliance question. Changing it would mean rewriting §10 deliberately, not as a side effect.

### 4.3 Growth, dual-anchor scale on the real-terms trend, against the national pool (v5.2)

**Since v5.1 (2026-09-15) the trend growth is scored on is the REAL-terms 12-month change**, the nominal HM Land Registry HPI change deflated by ONS CPIH for the same month:

```
trendReal = ((1 + trend/100) / (1 + CPIH/100) − 1) × 100     rounded once to 1dp, then used as the input
```

so that the 5.0 anchor means *prices held their value against inflation*, not *did not fall in cash terms*. `context.priceTrendPct` stays the nominal figure — it is a published field integrators read — and `context.priceTrendRealPct` and `context.inflationPct` sit beside it, so the score can be reproduced from the response. **Why:** costed before deciding (`scripts/cost_real_growth.py`), at CPIH 2.8% for June 2026, **25 of the 77 boroughs the product called "rising" were falling in real terms** — a borough at +2.2% nominal was losing value, and the panel said "rising". The form is the exact ratio, not `trend − CPIH`; the difference is a few hundredths of a point at these rates and the exact form costs nothing. **New York is NOT deflated**: no US inflation series is held, and dividing a dollar trend by a UK index would be a number nobody measured, so its growth stays nominal and `context.growthBasis` says `nominal` (sterling cities say `real`). The deflator for each vintage lives in `CPIH_12M_PCT` in the engine, one entry per vintage, because `?compare=previous` recomputes the previous score under the current formula and deflating May's trend by June's inflation would manufacture movement.

Growth is then a **dual-anchor** scale on that trend. A flat market — prices holding their real value — sits at the midpoint, and each tail is scaled to its own extreme **across the whole currency pool** (since v5.2, 2026-09-16; within the city until then):

```
growth = 5 + (trend / max_trend) × 5    where trend > 0   (max_trend = fastest real-terms riser in the pool)
growth = 5                              where trend = 0
growth = 5 − (trend / min_trend) × 5    where trend < 0   (min_trend = steepest real-terms faller in the pool)
```

all then clamped to 0–10, with `trend` read as the real-terms figure from v5.1. The fastest-rising borough **in the pool** scores 10, the steepest-falling scores 0, and a market holding its real value scores exactly 5. The pool is every borough sharing the currency — the 94 sterling boroughs across all twelve UK city-regions, or New York's five for USD — the same pool §4.2 uses for affordability, for the same reason.

**Why the pool and not the city (v5.2).** With each city scaled to its own extremes, **one borough per rising city scored 10.0 and one per falling city 0.0 every month, by construction** — 22 of 94 boroughs on a rail whatever their trend, and a city's leader changing hands was a full-scale flip. Replayed over 24 months of HPI (2024-08 to 2026-07, all 94 sterling boroughs, deflated month by month), the mean month-on-month change in a borough's growth score was **1.44 points, 8.2% of transitions moved five points or more, and the mean within-city spread was 8.79 of 10**. The July 2026 roll made it visible: Hartlepool's trend went +0.8% → +5.5% and its growth **0.0 → 10.0** because Teesside's leader changed hands; Newport 8.5 → 0.0 for the same reason in Cardiff's four. Pooling the 94 real trends **halves the churn (0.76 mean; 0.2% moving five or more)** and leaves one borough at each rail. Smoothing the input instead — a three-month mean — was measured and rejected: it barely touches the churn (0.95) because the per-city rails remain, and it would publish a trend that no longer equals HMLR's own `Annual_Change`, which is what an integrator verifies against the source. The within-city standing the old scale implied is published beside the score as `context.growthRankInCity` (`{rank, of}`, 1 = fastest real-terms riser of the city), exactly as `priceRankInCity` did for affordability at v5.0. Growth is therefore **comparable between cities**: a borough rising 3% in real terms scores the same in Teesside as in London.

**Why the midpoint is absolute and the tails are relative.** The 5.0 anchor is a real-world fact (0% price movement), so it does not drift when the pool is re-based at a refresh. The extremes are pool-relative, which keeps the scale usable when the whole market moves. This is the same relative reasoning applied to both directions rather than only upward.

**Why the tails are scaled separately.** The London cohort's trends ran from −28.1% to +3.1% as of the 2026-Q2 snapshot (the sterling pool's real trends run −21.3% to +4.7% at September 2026). A single symmetric map across that range would compress every rising borough into the top fifth of the scale, making +3.1% nearly indistinguishable from +0.4%. Scaling each side to its own extreme keeps both tails legible.

**What this replaced (v3.2–v3.3).** The previous formula was `clamp((trend / max_trend) × 10, 0, 10)`, scaled against the fastest riser alone. Every falling borough therefore floored at 0: **fourteen of the thirty-three London boroughs shared one value**, and Ealing scored identically to the City of London despite a difference of nearly thirty percentage points. The component carried no signal for 42% of the map, and the API had to publish a caveat stating that growth "cannot tell a slight dip apart from a steep fall". Under v3.4 the same cohort yields 21 distinct values, and only the steepest faller sits on the floor. See §20 for the full changelog entry.

For the London cohort as of the 2026-Q2 snapshot, `max_trend` was +3.1% (Waltham Forest) and `min_trend` −28.1% (City of London); **twenty** boroughs carried negative 12-month trends. For the sterling pool at September 2026 (v5.2), `max_trend` is +4.7% real (Sunderland) and `min_trend` −21.3% real (Westminster); the London comparison on `/v1/changes` names those yardsticks, qualifying one outside London with its city.

> **Corrected 2026-08-10.** The figures above previously read −28.2% to +5.0%, with fourteen boroughs negative. Those came from London's held `trend` values, which matched **no** month of HM Land Registry HPI — while the same test identified the *price* source at 33 of 33. The 2026-07-24 quarterly refresh (§18) rolled prices to May 2026 HPI and did not roll trends with them. The values are now HPI 2026-05 throughout, verified by `scripts/build_hpi_prices.py --check`, which is a blocking preflight gate. The distinct-value count fell from 28 to 21 because the corrected cohort is more tightly clustered, not because the formula changed.

**Why not absolute thresholds?** UK property markets are cyclical; absolute growth thresholds would need re-calibration every market cycle. Pool-relative scaling captures *relative momentum across the covered market*, which is more durable as a signal.

**A note on backward-looking signals:** the growth component reflects realised historical trends. Past growth does not predict future returns. The component is descriptive context, not a forecast.

### 4.4 Liveability, weighted sub-components

Liveability is a weighted combination of four sub-scores:

```
live = 0.35 × schools + 0.30 × crime + 0.25 × transport + 0.10 × healthcare

**An unreadable source produces NO band, and that is not the same as a band of
zero.** `points_within()` in `build_borough_bands.py` returns `None` when the
NaPTAN or NHS index is EMPTY - which means the register could not be read, not
that every postcode is far from a station - and the loaders refuse a zero-row
read outright. A *populated* index with no station near a borough still returns
`0.0` and still bands `poor`, because that is a measurement of a genuinely
poorly-served borough. Until 2026-08-21 the two were the same value, so a
renamed upstream column would have published `transport: poor` for every borough
in the country - into both score holders at once, which is why comparing them to
each other could not detect it. See `tests/test_empty_source_guards.py`.
```

**When a sub-score has no data (added 2026-08-09).** An absent input is not
filled with a placeholder. Its weight is redistributed across the sub-scores
that do exist, **in proportion**, so the remaining weights still sum to 1.0 and
their relative emphasis is unchanged. Dropping schools leaves crime at three
times healthcare exactly as declared above.

Below **two** of the four inputs, liveability is not published at all: `live` is
omitted from the response and the *component* weight is redistributed across
Quiet, Affordability and Growth by the same rule. One surviving sub-score scaled
to 1.0 would make `live` mean that one thing under a label promising four.

This replaced a fixed 5.0 fallback, which was not neutral. London's computed
liveability spans 5.5–8.4, so 5.0 sat below every real borough: a place with no
data scored worse than the worst place with data, and filling in one of four
fields could push a place *lower*. Redistribution removes both effects.

The mechanism follows the v3.3 growth decision in §5.1, which redistributed a
dropped component's weight across the others *in proportion* so that relative
emphasis was preserved and the weights still summed to 1.0. The circumstances
differ — §5.1 drops a component deliberately, this drops one for want of data —
but both refuse the same substitution: a component that is **not counted** must
never be rendered as a component **counted as poor**.

*Worked example.* City of London has no Progress 8 figure, because it has
effectively no state secondary provision. Its schools weight of 0.35 is spread
across the other three in proportion — crime 0.30/0.65, transport 0.25/0.65,
healthcare 0.10/0.65 — and its liveability is computed from what is actually
known about it. Its published `context.liveResolution` reports `partial`.

*Second worked example, and the reason this rule exists.* Greater Manchester
has schools and crime but no transport or healthcare — 2 of 4. Under the old
fallback its ten boroughs spanned 4.5–6.4, compressed toward 5.0 by two
invented inputs; under redistribution they span 4.3–7.2. Both figures describe
the same places. The difference is that one of them is partly a statement about
data we do not hold.

### 4.4.1 Which liveability inputs each city has

Not uniform, and the response says so per request via
`context.liveResolution`. Cross-city comparison of `live` should account for
this: a two-input composite is a narrower claim than a four-input one, even
though both are on 0–10.

| City | schools | crime | transport | healthcare | Resolution |
|---|---|---|---|---|---|
| London | Progress 8 | ONS Table C4 | curated | curated | `measured` (32 of 33; City of London is `partial`) |
| New York | curated tier | NYPD CompStat | curated | curated | `measured` |
| Greater Manchester | Progress 8 | ONS Table C4 | — | — | `partial — 2/4` |

Below **two** inputs the component is omitted entirely rather than published,
and `liveResolution` reads `unavailable`. This is why one measured input is
reported as `unavailable` rather than `partial`: `partial` would describe a
number the caller never receives.

#### Schools (35% of liveability), DfE Progress 8

```
school_score(p8) = max(0, min(10, 5.0 + 5.0 * p8))
```

Where `p8` is the local authority's average Progress 8 score from the DfE Key
Stage 4 performance statistics.

**Why Progress 8, and why these anchors.** Progress 8 measures the grades a
cohort achieves against pupils nationally who had the same Key Stage 2 starting
point. It is *defined* such that the national average is approximately 0.0, and
±1.0 means a full grade per subject better or worse than similar pupils. Both
are real-world quantities rather than artefacts of whichever areas happen to be
in the dataset, so the mapping is:

- `p8 = 0.0` → `score = 5.0` — the national average
- `p8 = +1.0` → `score = 10.0` — a grade per subject above similar pupils
- `p8 = -1.0` → `score = 0.0` — a grade per subject below

Observed local-authority scores span roughly −0.90 to +0.73 nationally, so
nothing clamps in practice. Because the anchors are external constants rather
than the loaded cohort's extremes, scores remain comparable both between areas
and across data vintages.

**Being intake-adjusted matters here.** Raw attainment (Attainment 8) correlates
heavily with local affluence, which this model already prices into the
`afford` component. Using it would let the same underlying factor enter the
composite twice. Progress 8 measures what schools add to the pupils they have.

**What this replaced, and why.** Until methodology v3.5 the schools input was a
four-value vocabulary (`outstanding`/`excellent`/`good`/`mixed`) mapped to
10/9/6/3 and described as anchored to the Ofsted grade distribution. Two
problems, both material:

1. **The bands were not derivable from Ofsted data.** Checked against the Ofsted
   management-information release, no threshold on "percentage of schools Good
   or Outstanding" reproduced the stored values — `excellent` spanned 90.9-100%
   and `good` spanned 83.3-100%, so Westminster at 100% was banded `good` while
   Richmond at 100% was banded `excellent`. They were editorial assignments.
2. **The underlying measure had been withdrawn.** Ofsted abolished single-word
   overall-effectiveness grades in September 2024. Only around 44% of schools
   still carry one, and that remainder is precisely those not yet re-inspected,
   so the sample is both shrinking and non-random. Around 87% of what remains
   is Good or Outstanding, so the measure barely separated one area from
   another. Its replacement framework covered under 1% of schools at the time
   of the change and uses an incompatible vocabulary.

**A caveat on vintage.** Progress 8 cannot be calculated for 2024/25 or 2025/26:
those cohorts sat Key Stage 2 in 2019/20 and 2020/21 when national tests were
cancelled, so no prior-attainment baseline exists, and the DfE announced in
April 2024 that there would be no replacement measure for those years. *Corrected 2026-08-25: this used to conclude that 2022/23 was therefore
terminal, which was a non sequitur and wrong - the cancelled baselines belong
to the 2024/25 and 2025/26 cohorts, while the 2023/24 cohort sat KS2 in 2019
and has a full measure, published by DfE in February 2025 (2023/24 Revised,
LA-level).* **Underflight serves 2023/24 Revised since 2026-08-27**, and 2023/24
IS the last edition until 2026/27 publishes (~autumn 2027). This is disclosed per
response in `sourceBreakdown`.

*Roll note, 2026-08-27.* The move was costed before it was taken: **72 of the 79
boroughs carrying a Progress 8 value changed, 7 did not, and nothing moved by
more than ±0.20** (min -0.18, max +0.20, mean +0.008, median -0.01, 33 improving
against 39 worsening, none dropping out of the release). That is currency rather
than a re-basing, which is why it did not need the treatment a weighting change
gets. One upstream schema change: DfE renamed the `gender` column to `sex`
between the two releases, and `build_progress8.py` accepts both — its
`len(out) < 100` floor is what turned that rename into a loud failure instead of
a silent empty extraction.

**A caveat on granularity.** Progress 8 is published at local-authority level,
so every address within a borough receives the same schools sub-score. It
describes the borough, not the specific catchment of a given property.

#### Crime (30% of liveability)

```
CRIME_TO_SCORE = max(0, min(10, 10 - (rate - 50) / 15))
```

Where `rate` is total recorded offences (excluding fraud) per 1,000 residents
per year.

**Source.** ONS *Crime in England and Wales: Police Force Area data tables*,
Table C4, which reports rates per 1,000 population for Community Safety
Partnership areas — these correspond to local authorities in almost all cases,
including every London borough. The denominator is ONS mid-year population
estimates. The separate CSP-level dataset was discontinued; these figures now
ship inside the Police Force Area workbook.

**Offence breakdown (display only, not scored).** The borough panel names the
three largest offence categories from the same Table C4 row, each with its
rate per 1,000, its share of the borough's total, and its ratio to the
**London** median for that offence. The London median is the comparator for
every city, deliberately: the panel's headline sentence already compares each
borough's total against the London median, so the breakdown uses the same
yardstick and "x the London median" is true wherever it prints. Derived for
all eleven site cities since 2026-09-13 (85 of 91 boroughs; the City of
London, whose rate ONS suppresses, and New York carry none). Before that it
was derived for London alone, and the panel described the other 53 boroughs'
breakdown as "not published" - which it never was.

**Calibration:**
- `rate = 50` → `score = 10`
- `rate ≈ 88` → `score ≈ 7.5` (close to the London median)
- `rate = 125` → `score = 5.0`
- `rate = 200` → `score = 0.0`

Tested against the year-ending-March-2026 release, exactly one of 43 London and
Greater Manchester local authorities clamps (Westminster, discussed below), and
none clamps at the top. The band is therefore left unchanged at v3.5.

**Corrections made in v3.5.** Three boroughs carried values that had been
compressed to fit inside the 50-200 band rather than drawn from the source:
Westminster held 175 against an actual 355.5, Kensington and Chelsea 95 against
145.8, and Camden 130 against 173.3. All three are high-crime central boroughs,
and the effect was to understate them. They now carry the published figures.

**Corrected 2026-08-03.** This section previously continued: *"The other 29
boroughs already agreed with the release within 10 per 1,000 and were left
untouched, so v3.5 is a tail correction rather than a vintage roll."* That was
false. It rested on three spot checks — Richmond, Sutton and Enfield, all
genuinely correct — generalised to the cohort without enumeration. Compared
against every London row of the published workbook, **29 of the 33 boroughs
disagreed with the source they cited**, seven of them by more than 10 per 1,000:
Barking and Dagenham held 105 against 84.2, Hillingdon 72 against 91.6, Croydon
98 against 80.4, Tower Hamlets 120 against 106.6, Hammersmith and Fulham 96
against 107.0, Merton 70 against 59.3 and Harrow 70 against 59.5. Seventeen
boroughs carried a crime sub-score wrong by more than 0.3. Only the three
corrected on 2026-08-02 matched exactly.

All 33 now carry the published figures. `scripts/refresh_crime_from_ons.py
--check` reads every London row rather than sampling, so this cannot recur
silently: it exits non-zero on any drift. The v3.5 change was therefore a tail
correction *of three boroughs*, and a full re-verification of the other 29
followed a day later.

**A material caveat on city-centre areas.** Recorded-crime rates divide offences
by *resident* population, so districts with large commuting, student or visitor
populations are systematically overstated — the crime is counted, the people are
not. ONS flags this explicitly and, for the same reason, **declines to publish a
rate for the City of London at all** owing to its very small resident
population. Underflight currently carries an estimated figure there; treat it, and
Westminster's 355.5, as artefacts of the denominator rather than as statements
about how safe those places are to live.

**A second caveat.** Police-recorded crime reflects both offending and reporting
behaviour, which varies with confidence in the police and with force recording
practice. These figures should be read as "police-recorded crime rate", not as
"true crime experience".

#### Transport (25% of liveability), categorical access tiers

```
TRANSPORT_SCORE = {
  'excellent': 10, # Multiple Tube/Rail lines + Elizabeth Line/DLR within 10 min walk
  'good': 7, # Tube or Rail within 10 min walk, multiple bus routes
  'moderate': 4, # Bus + occasional rail; 10-20 min to fixed-line transit
  'poor': 2, # Bus only or distant rail; car-dependent
}
```

**Why these tiers?** Transport for London publishes a Public Transport Accessibility Level (PTAL) score from 0 (worst) to 6b (best), see [Reference 5, §19](#19-references), combining frequency, walking time, and route count. Underflight uses a simplified 4-tier mapping that approximates PTAL bands:
- 'excellent' ≈ PTAL 6a-6b (rare; central boroughs and some Crossrail nodes)
- 'good' ≈ PTAL 4-5 (most inner London)
- 'moderate' ≈ PTAL 2-3 (outer London with rail)
- 'poor' ≈ PTAL 0-1 (some outer boroughs, car-dependent)

The 4-tier reduction sacrifices fine resolution for interpretability. A future version of the methodology may switch to direct PTAL-band scoring once we have postcode-resolution PTAL data integrated.

#### Healthcare (10% of liveability), categorical access tiers

```
HEALTH_SCORE = {
  'excellent': 10, # Major teaching hospital + good GP coverage + walk-in centres
  'good': 7, # Full A&E + good GP coverage
  'moderate': 4, # GP capacity issues, A&E access requires travel
}
```

**Why only 10% of liveability?** Healthcare access varies less across London than schools, crime, or transport. Most boroughs have access to a full A&E within 5 km (the NHS England target). The differentiator is between "excellent" boroughs (Camden, Southwark, Tower Hamlets, with King's, UCH, Royal London) and "moderate" ones (Waltham Forest, Haringey, with Whipps Cross under rebuild and capacity-pressured GPs). Weighting healthcare lower reflects its lower variance and avoids penalising "good" boroughs disproportionately.

**Roadmap.** A future v3.0 of the methodology will replace the categorical lookup with direct sampling of Care Quality Commission (CQC) ratings, see [Reference 8, §19](#19-references). CQC ratings use the same 4-tier structure as Ofsted (Outstanding / Good / Requires improvement / Inadequate) and are the official UK regulator's published assessments. This will give per-trust resolution rather than borough-aggregate.

### 4.5 Per-postcode quiet, Haversine geometry (v3.0)

When the API receives a postcode that resolves to lat/lon (UK postcodes via postcodes.io), the **Quiet** component is computed at *postcode resolution* rather than borough-aggregate, using Haversine distance to airports and flight-path geometry. This is the same algorithm the consumer site has used for 290+ neighbourhoods since launch (`calcScores()` in `index.html`; cited by function name because a line range in an 8,500-line file drifts - the range previously given here pointed at CSS); v3.0 ports it to the API.

**Algorithm (per postcode):**

```
noise_score = 0

# 1. Airport proximity, distance to nearest major airport in km
nearest_ap_dist = min(haversine(postcode, airport) for airport in AIRPORTS)
if nearest_ap_dist < 3: noise_score += 5
elif nearest_ap_dist < 6: noise_score += 4
elif nearest_ap_dist < 10: noise_score += 3
elif nearest_ap_dist < 15: noise_score += 2
elif nearest_ap_dist < 20: noise_score += 1

# 2. Flight-path proximity, distance to nearest waypoint of any path
min_path_dist = min(haversine(postcode, waypoint) for path in PATHS for waypoint in path)
if min_path_dist < 1: noise_score += 4
elif min_path_dist < 2: noise_score += 3
elif min_path_dist < 4: noise_score += 2
elif min_path_dist < 6: noise_score += 1

# 3. Major-airport bonus
# London: +2 if LHR < 15 km
# New York (v5.6): +2 if the NEAREST of its four airports < 15 km (scaled);
# its +1 LaGuardia term was retired with the hand-drawn geometry
if major_airport_dist < 15: noise_score += 2

quiet = max(0, min(10, 10 - noise_score))
```

**Airports tracked:**
- **London**: LHR, LGW, LCY, STN, LTN
- **NYC**: JFK, LGA, EWR, TEB

**Flight-path geometry (v5.3, 2026-09-26): derived from the UK AIP.** London's corridors are generated by `scripts/build_flight_paths.py` from the UK Aeronautical Information Publication (AIRAC 09/2026), and the procedure behind each one is recorded in `data/flight-procedures.json`:

- **Final approaches**, every runway end at Heathrow and London City: the extended centreline from the published threshold (AD 2.12) out to where an aircraft on the published ILS glide path (AD 2.19) passes 3,000 ft. Heathrow's 3.0° gives 9.4 NM, between the AIP's own 2,500 ft daytime and 10 NM night joining rules; London City's 5.5° gives 5.1 NM.
- **Departures**, cut at 20 km along track: Heathrow's twelve Noise Preferential Routes geometrised from the wording of EGLL AD 2.21 paragraph 8 (magnetic radials corrected by the AIP's published 1.24°E variation), and London City's RNAV departures from their SID coding tables, which list every waypoint's coordinates in the order flown.
- **The segment from a holding stack to the final approach is not drawn.** EGLL AD 2.22 says it is "flown under direction from the Radar Controller": there is no published track, so any line would be invented.

Before v5.3 the corridors were hand-drawn, and four Heathrow "stack" lines ran from each hold straight to the runway - Ockham and Bovingdon due north-south into two east-west runways - while the departure lines fanned off the runway end where the published routes run straight ahead first. A member of the public pointed this out ("look up the SIDs and arrival charts... nobody turns that early"), and they were right. Gatwick, Luton and Stansted carry no London corridors, as before. **Since v5.4 the nine other UK airports are derived the same way**: every runway end's final approach (Manchester 23L and Cardiff 12 have no ILS, so the 3.0° vertical path angle their RNP approach charts publish), and departures from the SID coding tables where an airport publishes them - Birmingham (eight routes) and Newcastle (three). Manchester, Leeds Bradford, Liverpool, Bristol, East Midlands and Cardiff publish conventional SIDs without coding tables, whose charts cannot be read as coordinates, so their departures are not drawn yet; Teesside publishes no SIDs at all, so none is the true answer there. East Midlands feeds both Leicester and Nottingham. New York's eight corridors are unchanged: the UK AIP does not cover them. Each corridor is a sequence of waypoints at 1 km; the shortest distance to any waypoint is the proxy for distance to the corridor.

**The corridor penalty is fitted, not assumed (v5.3).** The corridor ladder (4/3/2/1 points at under 1/2/4/6 effective km) is scaled by `CORRIDOR_WEIGHT = 0.3`. `scripts/fit_corridor_weight.py` scores every DEFRA-measured postcode in every city with a loaded raster (26,233) through the geometry tier, picks the weight that minimises mean absolute error on a train half split by a hash of the postcode, and reports the other half. At the old full weight the airport term and the corridor term both penalised the same postcodes near every runway, and London's estimate read a mean 1.8 points louder than DEFRA's maps. Held-out results:

| City (test half) | Postcodes | Error at weight 1.0 | Error at 0.3 | Signed bias at 0.3 |
|---|---|---|---|---|
| London | 9,402 | 2.273 | **1.277** | −0.15 |
| Greater Manchester | 1,089 | 2.238 | **2.047** | +0.25 |
| West Midlands | 701 | 2.407 | **1.707** | −0.32 |
| Bristol | 630 | 2.329 | **1.258** | −0.91 |
| Merseyside | 526 | 3.208 | **2.045** | −2.01 |
| Leicester | 232 | 3.376 | **2.546** | −1.93 |
| West Yorkshire | 218 | 2.668 | **1.389** | −0.67 |
| Nottingham | 212 | 2.862 | **2.040** | −0.81 |
| All | 13,115 | 2.359 | **1.431** | −0.29 |

Every city with at least 150 test postcodes improves; Tyne and Wear (105) is too thin to report on its own. **The yardstick has a blind spot, and it decided how it is used**: DEFRA maps only the loud strip around each airport, so it rewards corridors that hug the runway axis and cannot see a departure route where it turns out of that strip. Measured, the AIP geometry at full weight scored *worse* than the hand-drawn lines (2.16 against 1.97 in London). So DEFRA sets the SIZE of the penalty and never the geometry, which comes from the published procedures.

**The airport term is runway-shaped (v5.5, 2026-10-01).** Until v5.5 the airport term laddered the straight-line distance to the airport whatever the direction, as though its noise were a circle. Aircraft noise lies in a strip along the runway, because every arrival and departure flies down that line, and the circle paid for it beside the runway: 3–15 km out, the estimate erred by 1.30 points within 15° of the runway axis and by **3.66 at 30–60°, all of it reading too loud**. Since v5.5 the distance the ladder reads is `sqrt(along² + (4 × side)²)`, where `along` and `side` are the parts of the airport-to-postcode distance along and across the runway axis: unchanged straight down the runway, four times longer directly beside it. Each airport's axis is the mean of its runways' published bearings (UK AIP AD 2.12), generated into both the API and the site by `scripts/build_flight_paths.py`; New York's airports keep a circle. The corridor weight is refitted with it, **0.3 → 0.5**, because the two trade off: a narrower strip removes noise beside the runway, and a heavier corridor term restores some of it under the flight paths.

*How 4 and 0.5 were chosen* (`scripts/fit_airport_shape.py`, re-runnable in about 20 seconds, with an advisory preflight `--check`). Two yardsticks, because one is biased. **On the strip**: the 26,233 DEFRA-measured postcodes and the same train/test split as above. DEFRA maps only the loud strip, so this yardstick alone rewards ever narrower shapes. **Beside it**: DEFRA's aircraft rasters hold no below-floor zeros, so a blank cell inside a raster's box is ground below that raster's lowest band, measured at 40 dB (quiet exactly 10) or 49 dB (quiet at least 7.8, scored as a bound). That adds 164,699 exact and 14,895 bound readings; outside a raster's box nothing is claimed. Each shape's weight is fitted on the train half **under one rule: no city may come to read quieter than DEFRA's maps** (its bias may not rise above the circle's own, or above zero, by more than 0.05). The shape kept is the one with the lowest strip and below-floor error together. The rule is applied city by city on purpose. Judged over all cities pooled, k = 6 at weight 0.5 looked best and neutral (bias −0.01), but London is 72% of the strip, and that hid **five cities reading quieter than DEFRA**, West Midlands by 0.66.

| City (test half) | Postcodes | Strip error, circle | **v5.5** | Bias, circle | **v5.5** | Beside the strip, circle | **v5.5** |
|---|---|---|---|---|---|---|---|
| London | 9,402 | 1.277 | **1.088** | −0.15 | −0.34 | 1.224 | **0.779** |
| Greater Manchester | 1,089 | 2.057 | **1.643** | +0.20 | −0.16 | – | – |
| West Midlands | 701 | 1.706 | **1.247** | −0.42 | −0.28 | – | – |
| Bristol | 630 | 1.269 | **0.897** | −0.91 | −0.64 | 0.540 | **0.291** |
| Merseyside | 526 | 2.002 | **1.065** | −1.97 | −1.06 | – | – |
| Leicester | 232 | 2.559 | **1.334** | −1.98 | −0.63 | 3.634 | **0.058** |
| West Yorkshire | 218 | 1.390 | **1.150** | −0.65 | −0.44 | – | – |
| Nottingham | 212 | 2.041 | **1.159** | −0.80 | −0.30 | – | – |
| All | 13,115 | 1.431 | **1.141** | −0.30 | −0.38 | 1.226 | **0.770** |

Every city improves, and every city's bias stays negative or becomes negative: Greater Manchester's +0.20, the one city the circle read quieter than DEFRA, is now −0.16. The share of strip readings more than a point quieter than DEFRA falls from 23.3% to 15.8%. Beside-the-strip figures are shown only where a city has 150 or more test readings. **What moves**: on a 1% sample of live postcodes DEFRA did not measure (5,235, every city with an airport), **31% move**, 15.7% up (quieter, beside runways, by up to 5.8 points) and 15.2% down (under corridors, from the heavier weight, by at most 0.8); mean **+0.31**, about +0.10 on the `balanced` headline. Postcodes DEFRA's maps cover are scored from its raster and do not move; borough bands, borough scores and the area pages do not move. **Provisional** for the same reason as the corridor weight: DEFRA Round 4 maps 2021 (§4.6), so both are refitted when a normal-year yardstick lands.

**New York is fitted to its airports' noise monitors (v5.6, 2026-10-16).** Until v5.6 New York's estimate read eight hand-drawn corridors and treated each airport as Heathrow-sized, and against the Port Authority of New York and New Jersey's permanent noise monitors it read quieter than measured at 15 of 17 JFK monitors, by 2.4 points on average. It is now built the way the Bay Area's is (`scripts/measure_us_quiet_yardstick.py`):

- **Routes:** the FAA's coded instrument procedures for JFK, LaGuardia, Newark and Teterboro (finals and coded departures), kept only for the runway directions flown at least 10% of the time, because a published runway is not a busy one. Runway use is counted from aircraft positions via adsb.lol (ODbL 1.0) over the months the monitors cover: every third day from 1 January to 30 July 2026, 71 days (`data/us-runway-use.json`; a July-August count until v5.7).
- **Airport term:** one lobe per kept direction, runway-shaped on its side (`sqrt(along² + (4 × side)²)`, as in the UK) and four times the distance behind it. Since v5.7 a lobe runs **15 km** straight out and no further (`RUNWAY_LOBE_KM`): past its end the distance along it counts four times over, so the reading is continuous there. An endless lobe scored Lower Manhattan, 19 km out on the line of JFK's runway 31L climb-out, as though under it, 3 to 4 points louder than before, where US DOT's 2022 aviation noise map paints nothing and the FAA's coded climb-out turns away. 15 km is where a 3-degree glide reaches about 2,600 ft (the UK's drawn finals stop at 3,000 ft) and the radius of the major-airport term; of the lengths tried (8, 10, 12, 15, 20 km and none) it is the one that holds both regions' monitors with the Bay Area's fit unchanged.
- **Fitted:** each airport's size and the route weight, against the monitors' monthly DNL for January to July 2026 (the Port Authority's ANEEM readings, which also count the quieter events the conventional method misses) plus the measured Lden minus DNL gap (+0.01 to +0.27 dB), on the 28 monitors whose named street was confirmed. The rule is the Bay Area's: at every airport the estimate must read louder than its monitors on average. Fitted: JFK 2.05 (1.8 at v5.6), LaGuardia 1.35, Newark 1.0, Teterboro 0.3 (the floor of the search), route weight 1.0, and all four count as major airports.
- **Accuracy, nested leave-one-out:** mean absolute error JFK 1.04 (1.28 at v5.6), LaGuardia 1.25, Teterboro 1.70; Newark 3.90 on only two monitors. The mean error is negative, louder than measured, at all four.
- **Closed in v5.7 (2026-10-17):** v5.6 counted runway use over July and August while the monitors span January to July, so directions flown mostly in winter were under-represented, and JFK's north-west monitors (Howard Beach, 150th and 165th Avenues) read 2 to 3 points quieter than measured. Counted over the monitors' own months they read 0.0, 0.0 and +1.0 (held out).
- **Borough bands** are derived from the same estimate (`scripts/build_nyc_impact.py`, blocking `--check`): the population-weighted mean over each borough's 2020 ZIP Code Tabulation Areas (US Census Bureau ACS 2020-2024 population), mapped to the quietest band that does not exceed it, so no borough publishes quieter than its own estimate (Bill, 2026-10-16, on the audit's finding that the nearest band put Brooklyn at 5.0 over a 4.11 estimate). Queens severe → high, Brooklyn high → moderate-high, the Bronx low-moderate → moderate, Staten Island low → low-moderate; Manhattan (moderate) is unchanged. At v5.7 Queens moves high → severe: its estimate is 1.44, under the 1.5 cut; the other four keep their bands.
- **Site and API agree** at every point: `tests/us-quiet-site-parity.mjs` (blocking) runs both of the site's quiet ramps against `calc_postcode_quiet` at 713 grid points and every curated New York neighbourhood.

No UK value moves: the fitted fields are read only where a city's geometry carries them.

**Why this matters in practice.** The borough-aggregate Lden band masks within-borough variation. Concrete examples (computed against the live v3.0 API):

| Postcode | Borough | Borough Lden band | v2.1 quiet | v3.0 quiet | What v3.0 captures |
|---|---|---|---|---|---|
| `N1 7SX` | Hackney | low | 10.0 | **4.0** | Directly under the **Lambourne Stack** (LHR east-London arrival corridor); the borough-level "low" was wrong for this specific postcode |
| `TW3 4DX` | Hounslow | severe | 0.0 | **2.0** | Under LHR approach; v3.0 doesn't *worsen* severe-band postcodes (they were correctly 0.0) |
| `SW11 1AA` | Wandsworth | moderate | 5.0 | **7.0** | Battersea is south of major flight paths; the borough-aggregate over-counted this specific area's exposure |
| `SE1 9SG` | Southwark | low-moderate | 7.5 | **5.0** | Some LCY approach-east traffic + central-London flight density bring this lower than the borough-aggregate suggested |

This is a material improvement in within-borough accuracy. Some postcodes go up (correctly: they're quieter than the borough-aggregate suggested); some go down (correctly: they're under specific corridors the borough-level didn't reflect).

**Provenance.** Airport coordinates are taken from official sources (ICAO/IATA published locations). Flight-path geometry is derived from FAA / NATS / DEFRA published approach and departure procedures, simplified to waypoint sequences. Flight paths are reviewed annually as airline networks shift.

*Superseded for the UK (2026-10-07).* Every UK corridor and runway axis has been generated from the UK Aeronautical Information Publication (NATS) since v5.3-v5.5 (`scripts/build_flight_paths.py`, from `data/flight-procedures.json`), and the AIP is public but not openly licensed. New York's routes are the FAA's coded procedures since v5.6 (2026-10-16, below). Each response's `sources` credits the AIP, or the FAA and the adsb.lol runway counts, wherever the city's geometry comes from them (see §18).

**Why postcode wins over borough.** When postcode-level Haversine is available, it overrides the borough Lden band entirely (rather than blending). The borough Lden band remains in the `context.noiseImpactBand` field for transparency, but doesn't contribute to the score. Rationale: the borough Lden is itself an aggregate over many postcodes, including the one being queried; using both would double-count.

**Resolution chain (v3.1).** As of methodology v3.1, the score Lambda checks three resolution tiers in order, using the highest available:

1. **Raster**, direct DEFRA Lden sample at the postcode centroid via DynamoDB lookup. The gold standard, and **LIVE since 2026-08-06** — the quarantine described below was lifted once `data/aircraft-quiet-london.json` gave the consumer site the same measurements the API reads, so the two surfaces could no longer diverge. **Extended beyond London on 2026-08-12** to Birmingham, Bristol, East Midlands, Leeds Bradford, Liverpool, Manchester and Newcastle, via DEFRA's per-airport coverages.
2. **Postcode (Haversine)**, distance to airports + flight-path geometry (this section, §4.5). The top tier for the ~97% of postcodes in each city that DEFRA publishes no contour for.
3. **Borough (Lden band)**, borough-aggregate IMPACT_TO_QUIET lookup. Used when postcode lat/lon is not available.

The chosen tier is reported in `context.quietResolution` (`'raster' | 'postcode' | 'borough'`) so integrators can verify which tier produced the response. Since 2026-08-06 `'raster'` is returned wherever DEFRA published a contour and the table holds the row.

> **The quarantine below is HISTORY, lifted 2026-08-06.** It is kept because it
> records the failure mode — absence of measurement rendered as a favourable
> measurement — and the conditions that had to be met before the tier could
> return. Read it before re-enabling anything raster-shaped.
>
> **Extended to seven more airports on 2026-08-12, and the scope was measured
> rather than assumed.** DEFRA publishes a coverage per airport; twelve are on
> disk and only **seven** are loaded. Heathrow's and London City's are excluded
> because London's region export already covers London *better* — 35,352
> postcodes against their 17,330, so loading them would replace good coverage
> with less of it. Gatwick's, Luton's and Stansted's are excluded because all
> 3,704 of their readings fall outside `LAD_TO_BOROUGH` (Surrey, Beds, Essex),
> where `/v1/score` cannot resolve a city at all. The seven that remain carry
> **7,339 postcodes**, which is 0.6%–3.9% of each city — these are contour
> strips, not city rectangles.
>
> **What it corrects, measured against the geometry tier it replaces:** mean
> absolute difference **2.224 score points**, signed **−2.104**, meaning the
> geometry estimate reads those postcodes *louder* than DEFRA's map. London
> already received a correction of the same size (2.070) from its own raster, so
> before this change the product was ranking London postcodes measured one way
> against eight cities' measured another. **Caveat that must travel with these
> numbers: DEFRA Round 4 maps 2021, which DEFRA itself flags as atypical
> traffic.** Some share of the −2.1 is a real COVID-year reduction rather than
> estimator error. The change was made on *consistency* grounds — London was
> already on this basis — not on a claim that 2021 is representative.
>
> **⚠ Raster tier quarantined, 2026-08-03.** Tier 1 is bypassed in favour of tier 2.
> **The raster is not faulty and neither is the loader** — an earlier version of
> this note said otherwise, on the strength of an eight-postcode sample, and was
> wrong. `data/defra_lden_2022.tif` is the genuine DEFRA aircraft Lden map at 10 m
> resolution with values to 88.9 dB, its loudest cells falling exactly on
> Heathrow's two runway centrelines and London City Airport, and sampling it at
> correctly projected coordinates reproduces the stored values exactly.
>
> **The defect is coverage.** Aircraft contours are localised lobes: the raster
> holds data for 6.2% of its own grid, and **89.5% of London's postcodes fall
> outside them entirely** (measured over 22,622 live postcodes). The loader filled
> every one of those with 35 dB so they scored a perfect 10.0 — rendering *not
> measured* as *perfectly quiet*. The result was **98% of London on a single quiet
> value**, which cannot support this document's claim that Lden varies 10-15 dB
> within a borough. A single response could also report `noiseImpactBand:
> "severe"` alongside `quiet: 10.0`.
>
> **Effect on published scores:** quiet falls wherever the fill had inflated it —
> Heathrow moves 7.5 → 0.0, Hounslow 7.5 → 1.0. No weight, threshold or formula
> changed and both tiers were already documented here, so `METHODOLOGY_VERSION` is
> unchanged; only which documented tier answers has changed. It also closes a
> divergence in which the consumer site (always Haversine) published different
> numbers from the API for the same postcode.
>
> **What would let the tier return.** This said "two things" until 2026-08-04. It was
> wrong — there is a third, and it is the one now blocking.
>
> 1. **Done (code).** Uncovered postcodes must fall through to Haversine instead of
>    posing as raster hits. Guarded in the Lambda; the stored rows still hold the old
>    35.0 fill, but the read-side guard neutralises it, so a reload is tidiness rather
>    than a gate. The guard was widened on 2026-08-04 from an equality test on 35.0 to
>    a plausibility floor at 40.0 dB (the raster's true minimum), so a *different*
>    sentinel from some future loader cannot slip through the way 35.0 once did.
> 2. **Done 2026-08-04.** The band mapping is re-derived — see **§4.6**, which the
>    raster tier now uses instead of §4.1's borough table. TW6 1AP's genuine 58.2 dB
>    reading scored 7.5 under the old bands (an airport rated "fairly quiet") and
>    scores **2.7** under the v3.6 curve, inside the ≤ 3.0 that
>    `scripts/check_score_sanity.py` enforces.
> 3. **OPEN — the actual blocker.** The consumer site computes quiet from Haversine
>    geometry in `index.html` and has no access to the raster. Lifting the flag would
>    make the API answer from the raster for the 10.4% of London postcodes DEFRA
>    covers, while the site keeps answering from geometry — **re-opening, for 18,862
>    postcodes, the very site/API divergence this quarantine closed.**
>
>    The parity test will not catch it. `SiteApiGeometryParityTests` compares
>    `FLIGHT_PATHS` waypoints, which would still match; the API would simply stop
>    consulting them wherever a raster sample exists. Both halves stay self-consistent
>    — the same shape as the three-month divergence that test was written for.
>
>    Resolving it means choosing one of: serve the site's quiet from `/v1/score`, ship
>    the raster samples to the client, or accept and document the divergence. **That is
>    a product decision, not a data one**, and it is the last thing standing between
>    this tier and production.

**NYC ZIP centroids (v3.1, shipped).** NYC ZIPs now have static centroid lat/lon for ~110 ZIPs (sourced from the consumer site's `NYC_AREA_MAP`). This means NYC ZIP queries now use the v3.0 Haversine layer too, with the JFK/LGA/EWR/TEB airports and 8 NYC flight-path corridors. Within-borough variation is meaningful: 11201 (DUMBO) returns quiet=8 (north Brooklyn, away from JFK approach), while 11375 (Forest Hills) returns quiet=2 (under JFK / LGA traffic).

**Limitations of v3.0 / v3.1 Haversine (resolved when raster table is populated):**
- Airport-proximity bonus uses Euclidean-style distance, not flight-corridor membership. A postcode 5 km from an airport but to the *side* of the runway corridor is currently penalised the same as one directly under the corridor. Raster sampling will correct this.
- Flight-path waypoints are coarse polylines, not full flight-procedure geometries with altitude data. A postcode under a 9,000-ft transit gets the same noise score as one under a 1,500-ft final approach.
- NYC ZIP centroids are representative neighbourhood points, not true ZCTA polygon centroids. ~1 km of within-ZIP imprecision.
- **Helicopter noise IS modelled by the API** (since 2026-08-03). This line said it was not until 2026-08-31; see the correction under the divergence note below.

**Known divergence: the consumer site scores heliports, the API does not (recorded 2026-08-03).**
`underflight.app` adds a term this section does not describe: it measures distance to **five**
London rotary sites and adds a movement-weighted contribution to `noise_score`. `/v1/score`
had no heliport term until 2026-08-03. The term touches **14.1% of Greater London's land area**; outside
that, site and API now agree exactly.

> **A second divergence existed here and was closed on 2026-08-03.** This paragraph previously
> said the formulas were "otherwise identical, down to the same Haversine implementation and the
> same band edges". The implementation and band edges did match; **the geometry did not**. The
> 2026-05-07 trim recorded in §20 reached `index.html` and `scripts/audit_flight_paths.py` but
> never the score Lambda, which kept **85 waypoints across 12 corridors** against the site's
> **50 across 10** - including two whole corridors, `Approach N` and `Approach S`, that the audit
> removed. More waypoints means more chances to sit near one, so the API scored noisier wherever
> they differed: measured over 7,239 live London postcodes, `quiet` disagreed for **34.6%** of
> them and the API was the noisier side in **100%** of those. The Lambda now carries the audited
> geometry, and `test_flight_path_geometry_matches_the_site` asserts the two byte-for-byte so
> they cannot drift again. Heliports are now the *only* remaining difference, verified on five
> probes spanning both cases.

| Site | Rotary movements/yr | Source | Bands (<3 km, <5 km) | Share of London within 5 km |
|---|---|---|---|---|
| London Heliport (Battersea) | 12,000 | Planning cap, Wandsworth BC | +2, +1 | 4.79% |
| Elstree Aerodrome | 12,367 (2016) | Elstree Aerodrome Consultative Committee Guide, Hertsmere BC | +2, +1 | 0.97% |
| Denham Aerodrome | **not published** | — editorial, see §11 | +2, +1 | 1.50% |
| Royal London Hospital Helipad | ~1,600, daylight only | London's Air Ambulance annual mission report 2025 | +1, 0 | 4.71% |
| King's College Hospital Helipad | ~800, daylight only | Same report, smaller share — order-of-magnitude, see §11 | +1, 0 | 4.97% |

The weights follow from acoustics rather than preference: sound energy sums logarithmically, so
N movements contribute `10·log₁₀(N)` — the same basis as Lden under END 2002/49/EC, already
cited in §4.1. Battersea (40.79 dB-equivalent) and Elstree (40.92) are 0.13 dB apart and so
share a tier; the two air-ambulance pads sit ~8.75 dB lower, which on §4.1's ~5 dB bands is
nearly two steps. They are dropped **one** step, deliberately conservative — erring toward
keeping a noise penalty rather than removing one.

**Before 2026-08-03 all five scored an identical +2/+1**, which put two emergency helipads —
together 9.7% of London's land area, the largest footprint here — on the same footing as a
commercial heliport running roughly seven times their traffic. Contributions take the loudest
site rather than the nearest, consistent with the airport and flight-path terms, which also take
a single nearest source rather than accumulating.

This accounts for **every** observed site-versus-API difference on quiet, and for every case
where they agree. E1 8BL sits 1.10 km from the Royal London helipad, so the site scores quiet
**3** against the API's **5**; SW1A 1AA is 4.27 km from Battersea, giving **5** against **6**;
WC1E 6BT (5.13 km), TW3 1AA (12.61 km) and TW6 1AP have no heliport inside 5 km and match
exactly. It is not coordinate imprecision — both sides resolve identical latitude/longitude
and identical nearest-path distances.

The figures above **post-date** those examples: under the previous uniform weighting E1 8BL
scored quiet **3** against the API's **5**, and it now scores **4**. The site is still the
noisier of the two within 5 km of a rotary site, because the API models no rotary noise at all.

**What remains outstanding.** The tiers are now derived, but two inputs are not, and per §11 an
editorial choice must at least be *declared* as one:

- **Denham has no published movement figure.** Buckinghamshire Council, the Denham Aerodrome
  Consultative Committee and the aerodrome's own published material were all checked. Its weight
  is assigned by analogy to Elstree — a comparable general-aviation aerodrome with documented
  helicopter operations — and it affects 1.50% of London.
- **King's College's ~800 is order-of-magnitude,** inferred from London's Air Ambulance
  conveying to four major trauma centres with the Royal London taking ~40%. The tier would not
  change anywhere in the plausible range, since it sits far below the 12,000 reference either way.
- **The 3 km / 5 km radii and the two-tier structure itself are still editorial.** Only the
  *relative weighting between sites* is now derived.
- ~~**The API does not implement this term at all**, so the surfaces remain divergent within~~ **CLOSED 2026-08-03, corrected here 2026-08-31.** `calc_postcode_quiet` applies the heliport term (`HELIPORTS_LONDON`, `app.py:2144`, wired in at `:3355` under a comment recording the port). There is no site/API divergence here, and this document advertised one over 14.1% of London for four weeks after it was closed. The stale text read: divergent within
  14.1% of London until it is ported.

One thing settled deliberately: weighting rests on **noise exposure**, never on whether a
facility is socially desirable. Proximity to a trauma centre is a healthcare benefit and belongs
in the `live` component; importing it into `quiet` would double-count across components in
exactly the way §4.4's Progress 8 note guards against. The air-ambulance pads are weighted down
because they generate roughly a seventh of the movements, not because hospitals are good.

### 4.7 Environment, air quality + road noise + flood risk (v4.0, 2026-08-29)

Three inputs, weighted **air quality 0.45 / road noise 0.35 / flood 0.20**,
combined over whatever the borough actually has and rescaled in proportion when
one is absent.

Air quality keeps the largest share on the v3.9 reasoning: it is a **chronic**
exposure applying to every resident every day. **Road noise takes second on the
same reasoning** — it is the other continuous daily exposure, and largely from
the same traffic — but a smaller share, because its health evidence base
(annoyance, sleep disturbance) is softer than air quality's mortality one. Flood
stays smallest as the only **episodic** risk, near-zero for most of the country
(median 1.05% of postcodes at Medium-or-High). Flood is not weighted down
because it matters less to the household it happens to.

> **v4.0 re-composes the environment component; it does not re-cut the
> top-level split.** `env` stays at 0.14 for six personas and 0.18 for `family`
> and `laterlife`, and every other persona weight is untouched, so no persona's
> relative emphasis changes. See §5.

#### Road noise closes the "measured but display-only" category

Road noise had been derived for every covered city since 2026-08-11, drawn as a
map fill layer, and reported by `/v1/environment` — and **nothing scored it**.
It was the last input in that state. As of v4.0 every input this product
derives is either scored, or is a *measurement* published under a label naming
what it measures. Nothing is drawn on the map that a score silently ignores.

#### Why the continuous fields and not the bands

`build_borough_bands.py` writes a three-band summary *and* a continuous value
for each input. **The bands are a map-fill artefact and are far too coarse to
score** — measured 2026-08-29, 68.1% of `airQuality` is `moderate`, 54.9% of
`roadNoise` is `moderate` and 87.9% of `flood` is `low`. The continuous fields
discriminate properly:

| Field | n | Min | Median | Max | Distinct values |
|---|---|---|---|---|---|
| `airQualityWhoRatio` | 94 | 1.26 | 1.71 | 3.39 | 63 |
| `roadNoiseAboveWhoPct` | 90 | 27.90 | 55.00 | 95.60 | 85 |
| `floodMediumOrHighPct` | 90 | 0.00 | 0.73 | 20.02 | 75 |

(Counted over the Lambda's 99 borough records, the scoring holder. The flood
row read `81 / 1.05 / 31.39 / 76` until 2026-08-30: that maximum was Sefton's
mis-georeferenced 31.39, corrected to 0.27, and the count rose because Teesside
gained flood. See the 2026-08-30 changelog entry.)

**Road noise had the same trap one level down, and the obvious continuous field
is the wrong one.** Two are derived beside the band, and `roadNoiseLdenMedian`
looks the more plottable of the pair. It is not:

| Road field | Distinct values (n=73) | Interquartile range |
|---|---|---|
| `roadNoiseAboveWhoPct` | 69 | 50.2% → 63.6% (**13.4 points**) |
| `roadNoiseLdenMedian` | 41 | 53.0 → 54.7 dB (**1.7 dB**) |

They correlate at **0.931** — the same signal, very differently resolved. A
borough-wide median of a 10 m raster averages the quiet streets into the
arterials, so half the boroughs land within 1.7 dB of each other. Ramping the
median between two published dB thresholds (53 → 63) was measured and rejected:
it clamps **19 of 73 boroughs to a perfect 10**. *"Continuous" was never the
criterion; discrimination was.*

#### All three ramps are anchored on published thresholds

Not on the observed range. §7.1 already commits to this: *"no band is a
percentile or a tertile"*, because a scale defined relative to the other
boroughs cannot return "all of them are bad", which is the answer that would
matter most. A cohort anchor would also silently rescale every borough the next
time a city is added.

```
air quality   ratio 1.0x -> 10   WHO 2021 annual-mean guideline (NO2 10, PM2.5 5 ug/m3)
              ratio 4.0x ->  0   UK LEGAL LIMIT for NO2, 40 ug/m3 = 4x the guideline
              aq  = clamp(10 * (4.0 - ratio) / 3.0, 0, 10)

road noise      0% of postcodes at or above WHO 2018's road-traffic
                   guideline of 53 dB Lden            -> 10
              100% of postcodes over that guideline   ->  0
              rd  = clamp(10 * (1 - pct / 100.0), 0, 10)

flood         0% of postcodes at EA Medium-or-High -> 10
              10%                                  ->  0   the `high` cut in 7.1,
                                                           itself the 1%-annual-chance
                                                           planning line
              fl  = clamp(10 * (1 - pct / 10.0), 0, 10)
```

Both ends of the road ramp are the **natural limits of a share**, and the
threshold defining the share is WHO's, not ours. Two alternatives were measured
and rejected: zeroing at the `high` band cut of 66.7% (mirroring what flood does
with its own band cut) clamps 11 of 73 boroughs to 0, because flood's
distribution is crushed toward zero — median 1.05% — while road's median is
55.5%, the opposite shape; and anchoring the low end on the observed minimum is
the min-max trap this section already rejects.

> **The observed road range is 0.44–6.77 and the empty top of the scale is not a
> bug.** Its median score is 4.34, against air quality's 7.60 and flood's 8.92.
> The three ramps sit on their own published thresholds and are not expected to
> share a median. Road sits low because **WHO's 53 dB guideline is strict and
> most urban English addresses exceed it** — a borough scoring 10 would be one
> where no address is over the guideline, reachable in a rural district and by
> none of the urban boroughs covered today. That is a true statement about urban
> England, not a scale to rebase.

#### Coverage, and the floor of TWO inputs

`environmentResolution` reports which case a borough is in, mirroring
`liveResolution`.

| Case | Boroughs | Behaviour |
|---|---|---|
| `measured` | 90 | All three inputs |
| `partial` | 0 | *(empty since 2026-08-30 - Teesside's five gained flood when a partial mosaic became legal)* |
| `unavailable` | 9 | NYC's 5 (no UK source applies) and Cardiff's 4 (1 of 3, below the floor) |

**The floor rose from one input to two at v4.0, on a measurement rather than a
principle.** v3.9 set it to one and wrote down the risk it accepted: a
single-input score "may be systematically flattering", because the missing input
is often the one the borough would score worst on. That was right at two declared
inputs, where one of two is half of what the label promises. At three, one is a
third.

> **What was measured.** Adding road noise lowers every borough that *has* road
> data and leaves untouched every borough that does not — so a borough missing an
> input rises through the table by standing still. Had the floor stayed at one,
> the then-13 single-input boroughs would have moved from a median rank of 41 to
> **9 of 86**, and from 3 of the top 20 to **10 of the top 20**, with Teesside
> holding the top four places outright on one input of three.

**`env_single_input()` could not be the mitigation, because it has no consumer
and never had.** It is published as `context.environmentSingleInput` and is read
by nothing — not the site, not the area pages, not the extension; the only other
reference in the tree is a unit test asserting it is `false`. Its own docstring
said it existed "so ranking surfaces can exclude them", and no ranking surface
did. That is the same shape as `lineStatusAvailable`, fixed on 2026-08-27: **a
field only its producer reads is not a fix**, and a mitigation that was never
wired cannot justify a floor that depends on it. The ranking filter is
`environmentResolution`, which is published, is read, and says in its own text
that a `partial` borough is "not comparable with a fully-measured borough for
ranking".

`environmentSingleInput` is also now **literal to its name**. It used to return
`0 < len(scores) < len(_ENV_FIELDS)`, which agreed with the name only by
arithmetic accident while there were two declared fields; at three it would have
reported `true` for a borough with **two** measured inputs.

#### Leicester and Teesside: a recorded constraint that was not one

Until 2026-08-29 those two cities carried no road-noise or flood band at all,
and this document, `CLAUDE.md` and audit finding I6 all recorded it as a
property of the data. **It was not.** `fetch_defra_road_noise.py` and
`fetch_ea_flood_risk.py` are both per-city against **England-wide** coverages,
both cities are in England, both have boundary files, and neither appeared in
`NO_ROAD_COVERAGE` or `NO_FLOOD_COVERAGE`. The rasters had simply never been
fetched for the two cities that joined on 2026-08-11. *A measurement recorded
without its cause reads as a constraint.*

Three of the four fetches succeeded at the time. **Teesside's flood raster
landed on 2026-08-30**, and the reason it had not is worth keeping: one tile of
eight (E 476000-481000, N 524000-540000, the Boulby coastal corner of Redcar and
Cleveland, largely North Sea) renders blank on every attempt, and
`fetch_ea_flood_risk.py` correctly refuses to cache a blank render - *"a blank
render is an outage, not a risk-free area"*, the guard added for audit finding
C11. **That guard was right and is unchanged.** What was wrong sat beneath it:
one unusable tile ABORTED THE WHOLE CITY, so five boroughs lost flood over an
area of sea. A partial mosaic is legal now - the gap is written as `255`
(Unavailable), which is what that code means - and the blankness was verified as
genuine rather than assumed, by re-requesting the same extent at 10, 5.5 and
5 m/px and getting one colour every time. Teesside is `measured`.

#### What this changed

Environment now spans **2.9–8.2 across 90 published boroughs**, so at 0.14 the
component carries about **0.74 points** of total-score range — above the 0.5
threshold §7 sets for a material change, so the **14-day advance notice
applies**. As at this release no third-party integrator holds a key, so the
changelog carries the record (see the v4.0 entry in §20).

Measured across the 86 boroughs scored under both versions:

| | v3.9 | v4.0 |
|---|---|---|
| Median environment | 8.00 | 6.65 |
| Mean change | — | **−1.16** |
| Largest fall | — | −2.10 (Darlington) |
| Largest rise | — | +0.50 (Sefton) |
| Fell / rose / unchanged | — | 81 / 4 / 1 |

**The fall is new information, not a re-basing.** It is what counting a real
adverse exposure looks like the first time it is counted, and it is not uniform:
four boroughs rise, because the component is discriminating rather than
applying a penalty. Cardiff's four boroughs are the only ones that *lose* the
component, having 1 of 3 inputs.

Both holders carry all three continuous fields since this release
(`LAMBDA_FIELDS` in the builder), and `tests/test_borough_data_parity.py`
compares them. The ramps and the floor gained their first direct unit tests in
`backend/tests/test_score.py::EnvironmentComponentTests` — v3.9 shipped
`aq_to_score`, `flood_to_score`, `env_weights_for`, `env_component_scores`,
`env_resolution` and `env_single_input` with no unit test between them, reached
only through `resolve_query`.


### 4.8 The San Francisco Bay Area (release 2, built 2026-10-22, live in the API 2026-10-29; on the site 2026-11-07)

The Bay Area's 50 incorporated cities and towns (San Francisco, San Mateo, Santa Clara and Alameda counties) are
scored by `/v1/score` under `city=bayarea`, asked by city NAME (`borough=Palo Alto`) or by a ZIP of the four
counties. A ZIP spans cities, so it is scored as the city where HALF OR MORE of its 2020 residents live, and the
response says the shares (`location.zipResidents`, and the same sentence in `coverage.notices`): 94010 is 71%
Burlingame, 26% Hillsborough. A ZIP with no such city (a split, or a majority in an unincorporated community such
as Castro Valley) is not scored and answers 404 with its places and shares. Residents, not land: the land rule sent
94010 to Hillsborough and named 95014 "44% Cupertino" where 96% of its people live (Bill, 2026-10-23). The ZIP
chooses the city and adds no precision: it scores exactly as the city does by name. One table serves the site and
the API (`scripts/build_bayarea_zips.py`, from the 2020 Census's residents by block joined to ZIP areas: 147 of 165
ZIPs are scored as a city, and 7 small cities hold no ZIP's majority). The
consumer site showed the Bay Area as facts with no score until its own release (Bill, 2026-10-22: "API
first, site second"); since 2026-11-07 the full map, the front page, `/bay-area/` and 50 area pages show each
city's API score, computed from the same records (index.html `BAYAREA-RECORDS`), on the US scales above and said
to be so: not comparable with a UK score.

**Every share is over RESIDENTS** (2020 Census blocks, weighted by population), never area or addresses.

| Component | Bay Area input | Scale |
|---|---|---|
| `quiet` | The US aircraft estimate fitted to SFO's 29 and San Jose's 13 noise monitors (section 4.5's New York method), read at every resident block | The city's band is the one at or below its residents' average (never quieter); 11 cities between 9.06 and 9.99 publish 7.5 |
| `afford` | US Census ACS 2020-2024 table B25077, the median VALUE of owner-occupied homes (not sale prices) | Log p5-p95 over the Bay Area's own pool (decision 2: one pool per US metro). 16 cities sit at the Census top code, "$2,000,000 or more": scored on that floor, the pool's 95th percentile, so 0.0; published as `avgPriceUsdAtLeast` with `priceTopCoded`, never as a price |
| `growth` | NOT SCORED | FHFA's trend is county-wide, so the 50 cities hold four values, and scaled against each other they sat on the rails (San Francisco 10.0, all 14 Alameda cities 0.0). Dropped and its weight redistributed (Bill, 2026-10-22); `context.priceTrendPct` reports the county's change |
| `live` | Crime: California DOJ OpenJustice 2025, violent and property crimes per 1,000 residents. Transport: the share of residents within 800 m of a BTS rail, metro or light-rail station | Crime on a US scale anchored on California's rate over the agencies that police residents, **21.39** (like for like with a city's own police: railroad, university, Highway Patrol and transit crimes, which no city rate holds, are left out). Transport on the UK's own cut-points (75/50/25%, parsed from `build_borough_bands.py`). Schools and healthcare are not held, so liveability is two inputs |
| `env` | Road: BTS National Transportation Noise Map 2022, the share in its 45 dB LAeq band or louder. Flood: the share in FEMA's Special Flood Hazard Area | Each on a US scale anchored on California's own share: road **6.88%**, flood **3.14%** (measured over every county). Air quality is not held |

**The US scale** (Bill, 2026-10-18): LINEAR on the California anchor, 10 at none, 5.0 at California's figure, 0 at
double or more (`us_anchored_to_score`), the shape of the UK's own road and crime ramps. The anchors are
California's published figures, recomputed from their sources by the builders, never the cohort's range. **None
of these scales is comparable with a UK score.**

**How a city's card words them** (2026-11-26): the headline on a Bay Area city's card (front page, full map, area page)
sets each held share against the same California anchor. Within a quarter of it either way (a ratio from 0.8 to 1.25) it
is not called more or less and is not said; at 1.25 or above it is "more" and at 0.8 or below "less"; at double or more
(the scale's 0) or half or less it is "far" more or less. A withheld input is not compared, and a crime rate the reader
marks as few residents (a city whose visitors outnumber its residents) is shown but never leads. The pills add rail
access by the UK's transport bands and the aircraft band at its ends (low, high, severe). This is wording only: no score
moves. `scripts/build_bayarea_records.py` `answer()` is the one rule.

**Missing inputs follow the UK rule** (Bill, 2026-10-22): an input that cannot be measured is WITHHELD, never
estimated, and a component below its two-input floor is dropped and its weight redistributed. Withheld: flood
for 9 Santa Clara cities (FEMA has not determined the risk for over 5% of their residents), crime for the 5 cities
the San Mateo County Sheriff polices under contract (DOJ counts their crime in the sheriff's figures), and
transport for Emeryville (its only station is missing from BTS's file). Those 15 cities drop a component, and
some therefore rank high; each response names the input and the reason in `context.inputsWithheld` and
`coverage.notices`. Colma and Emeryville, small cities whose shops draw far more people by day than live there,
carry `context.crimeNote` beside an unchanged rate and score.

### 4.9 Energy ratings per council, context and not scored (added 2026-12-19)

`/v1/score` returns `context.epcDistribution` for every UK council area we cover: how its homes' Energy Performance
Certificates fall across bands A to G, overall and by tenure (owner-occupied, private rented, social rented), with
the median energy efficiency score. **No component reads it**, so no score moves.

- **Source.** MHCLG's Energy Performance of Buildings Register, the full domestic file (rebuilt on the 1st of each
  month; the count of 2026-12-19 used the file of 2026-12-01). Open Government Licence v3.0 for every field read.
- **Rule.** The latest certificate per home (UPRN) lodged in the ten years before the file's date (2016-12-01 to
  2026-11-30), counted by the council's ONS code (`LOCAL_AUTHORITY`; a certificate under Barnsley's or Sheffield's pre-2023
  code would be mapped to the current one, though this count found none), its band, its tenure as the assessor recorded it, and its score. A certificate with no
  UPRN cannot be matched to a home and is left out; each council's `certificatesWithoutUprn` says how many (2.1%
  overall, up to 11.3% in Haringey, where converted flats are often not matched).
- **Shares** are worked out from the counts when the API answers, each rounded once to one decimal. A tenure with
  fewer than 100 homes keeps its count and gets no shares.
- **Coverage is not every home.** A home must have a certificate when it is built, sold or let, so rented homes are
  likely better covered than owner-occupied ones, and the shares are of the homes counted. A band is the home as it
  was assessed.
- **Not a 2030 test.** The government's response of 21 January 2026 set 1 October 2030 for privately rented homes
  to reach the EPC C equivalent on new measures (fabric first, then heating or smart readiness). A band C share
  under the current certificate is context for that, never a count of homes that comply.
- **On the area pages (since 2026-12-20).** Each UK council's page shows its share at band C or above beside its
  city region's, then by tenure, under Property. The region's figure pools its councils' counts (every home with a
  certificate in the region, counted the same way), never an average of their shares, and is rounded once by the
  same rule. The page says it is not part of the score; the score's headline and highlights never read it. Homes
  whose tenure was not recorded (a median of 10.6% of a council's) are in its share for all homes and in no tenure's:
  the page gives their number and their own share, and says so where they lift the share for all homes above every
  tenure's (ten councils in this count).

**Checked against ONS.** ONS's *Energy efficiency of housing in England and Wales* (28 October 2025) publishes each
council's median score and share at band C or better from the latest certificate per home over ten years to March
2025. Counted on ONS's own window (`build_epc_distribution.py --measure --as-of 2025-04-01`), our median equals
ONS's for 70 of 97 councils and is within one point for 94; the band C share is within 2 points for 81 (mean -0.95).
The furthest is Barking and Dagenham (52.2% against ONS's 62.7%), not explained by the certificates without a UPRN
(0.9% of its rows there). A lead for the next count (code review, 2026-12-19): new-build flats lodged against
their building's shared UPRN would count as one home, lowering the share where much is newly built. On the current window the band C share reads 4.3 points higher on average: certificates
lodged since April 2025 rate higher. Built by `scripts/build_epc_distribution.py`; its `--check` (preflight) holds
`data/epc-distribution.json` equal to the Lambda's block. The register's file lists homes by address: it is deleted
once counted, and only figures for whole council areas are kept (§15).

### 4.6 DEFRA raster sampling (v3.1, loaded 2026-07-26, quarantined 2026-08-03)

When correctly populated, the v3.1 raster tier replaces Haversine with direct sampling of the DEFRA Strategic Noise Mapping (Round 4, 2022) Lden GeoTIFF at the postcode centroid. That remains the intended gold-standard method — but it is an aspiration, not a description of what runs today. **The table was loaded, found to be wrong, and the tier is quarantined; see the warning in §4.5.** This section describes the design, not the live path.

**Architecture:**
- DynamoDB table `london-flight-map-noise-raster` (deployed and loaded; **tier bypassed since 2026-08-03 — the samples are correct but cover only ~10% of London, see the §4.5 warning. The contents are not invalid; an earlier revision of this line said they were**)
- Schema: `postcode` (string, hash key) → `ldenDb` (number, dB Lden value)
- Score Lambda reads with `ProjectionExpression='ldenDb'` and converts dB to quiet score using the **v3.6 continuous curve below** (until 2026-08-04 it reused §4.1's borough band table, which is what made this tier unusable)
- LRU-cached at the Lambda level for repeat queries within a container

**The dB → quiet curve (v3.6, re-derived 2026-08-04).** A continuous linear ramp between two
published thresholds, replacing the six-value band table §4.1 documents for boroughs.

> **Superseded.** This paragraph argued `METHODOLOGY_VERSION` should stay `3.5` while the curve was called "v3.6". The constant has since moved to `3.8` (v3.6 transport, v3.7 healthcare, v3.8 the per-airport aircraft scale), so the reasoning below is kept only as the record of why the two were briefly allowed to differ. **The live value is `3.8`.** Historic note follows. "v3.6" names the curve, not the
> live methodology. The raster tier is quarantined, so **no request reaches this function** and no
> published score has changed; the version bumps to 3.6 on the deploy that unquarantines the tier,
> not before. Same reasoning as the 2026-08-03 quarantine entry, which also changed which
> documented tier answers without moving any weight, threshold or formula. Stated explicitly
> because a version that disagrees across surfaces is finding **#23** of the 2026-08-03 audit, and
> staging a curve under a version number is exactly how that starts.

| | dB Lden | Quiet | Source of the anchor |
|---|---|---|---|
| **Ceiling** | ≤ 45 | 10.0 | WHO Environmental Noise Guidelines (2018): aircraft Lden below 45 dB for residential areas, [Reference 2, §19](#19-references) |
| **Ramp** | 45 → 63 | 10.0 → 0.0 | Linear in dB, which is already perceptually reasonable — 10 dB ≈ a doubling of loudness |
| **Floor** | ≥ 63 | 0.0 | The UK's 57 dB LAeq,16h "onset of significant community annoyance" contour, re-expressed in Lden |

**Why 63 is not a free parameter.** Anchoring 10.0 at WHO's 45 dB, and requiring an airport to
score ≤ 3.0 (the invariant `scripts/check_score_sanity.py` enforces against the live API), forces
any linear ramp to reach 0.0 by ~64 dB. 63 is the point in that family with an independent
citation rather than one chosen to make a test pass.

**On the 57 dB figure.** It is `LAeq,16h`, **not** Lden. Lden carries +5 dB evening and +10 dB
night weighting, which puts 57 LAeq,16h at roughly 63 Lden for typical Heathrow operations. The
two must not be read as the same number.

**What changed, measured over all 18,862 covered London postcodes:**

| | old band table | v3.6 curve |
|---|---|---|
| Scored a flat 10.0 | 15,173 (**80.4%**) | 2,007 (**10.6%**) |
| Distinct values produced | 5 | 101 |
| Median | 10.0 | 6.7 |
| Heathrow `TW6 1AP` (58.20 dB) | 7.5 | **2.7** |
| Hounslow approach `TW3 4DX` (59.29 dB) | 7.5 | **2.1** |
| Bedfont `TW14 9QP` (72.97 dB, loudest) | 1.5 | **0.0** |

**Declared limitation — the mapped year is 2021, and it was not a normal year.** Round 4 is
published in 2022 but **maps the situation during 2021**, and Heathrow's Noise Action Plan 2024-2028 (p. 9)
says the 2021 results show *"a highly anomalous situation for most UK airports including Heathrow"*, because of
COVID travel restrictions — major
airports were even designated on the basis of movements *during 2021*. The understatement scales
with how hard each airport was hit, and sound energy sums logarithmically:

| airport | 2019 movements | 2021 movements | implied deficit |
|---|---|---|---|
| London City | 80,751 | **12,921** (16%) | **≈ −8.0 dB** |
| Heathrow | 1,312.9 a day (ERCD 2101, Table C6) | **535.0 a day** (41%; ERCD 2201) | see the measurement below |

**Measured at Heathrow (2026-09-26), replacing "a few dB".** The CAA publishes Heathrow's Lden
contours annually. The current edition is ERCD Report 2601 (August 2026, Table 12): 2025, when annual 24-hour
movements (1,315.0 a day) were 1% above 2024's and level with 2019's (1,312.9 a day, ERCD 2101 Table C6, calendar
2019), so it is a normal year for traffic to compare against. (ERCD 2601's summary says "2% below the 2019 level
(1347.1)", but 1,347.1 is 2019's average SUMMER 24-hour figure, as its para 2.15 says; summer against summer, 2025
was 0.2% lower. This page repeated the 2% until 2026-11-12.)
(rolled 2026-11-01 from ERCD 2501's 2024 figures, which put the 55 dB area at 148.4 km²). `scripts/measure_covid_understatement.py` measures DEFRA's
2021 areas from its Heathrow GeoTIFF (every contour lies wholly inside the raster, so none is clipped)
and holds them in `data/covid-understatement.json`; `--verify-caa` re-parses the CAA table:

| Lden | DEFRA 2021 | CAA 2025 | ratio |
|---|---|---|---|
| ≥ 55 dB | 75.6 km² | 142.4 km² | 1.9x |
| ≥ 60 dB | 30.1 km² | 59.0 km² | 2.0x |
| ≥ 65 dB | 9.1 km² | 21.4 km² | 2.4x |
| ≥ 70 dB | 3.2 km² | 7.0 km² | 2.2x |
| ≥ 75 dB | 1.5 km² | 2.7 km² | 1.8x |

So the map this product rests on shows Heathrow's noise footprint at about **half** its size in 2025, a year with
as many movements as 2019. That does not make 2025 a normal year for area: 2019's 55 dB contour was 176.2 km²
(Heathrow's Noise Action Plan, Table 7.1), 24% larger on the same traffic.

The two are **one model on two years, not two models.** Heathrow's Noise Action Plan 2024-2028 says the 2021 Lden contours
were produced by the CAA's Environment Research Consultancy Department with ANCON version 2.4 (p. 9), and that the CAA is
the competent authority for the noise mapping (p. 38); ERCD Report 2601 used ANCON version 2.4 for 2025; and our measurement
of DEFRA's raster reproduces the 2021 areas in ERCD Report 2201, Table 8, to within 0.1 km² at all five levels. Whether the
published raster is ERCD's grid as delivered or a re-run to the Directive's specification is not known. The gap is
one model's two years (traffic, fleet, runway use), so the ratio is an **order of magnitude for this caveat, never a correction
factor** - the rule below stands. It also reaches the corridor penalty: `CORRIDOR_WEIGHT` (§4.5) is
fitted against this 2021 map and inherits its understatement, so it is **provisional until a
normal-year yardstick exists**. Before v5.3 the geometry read 1.74 points louder than DEFRA; some of
that "error" was plausibly the geometry being nearer a normal year than the measurement was.

**Outdoor levels.** Lden is assessed outdoors, at the most exposed facade. Indoor exposure depends on
glazing and ventilation, which no public dataset records per property, so every aircraft figure here
describes the garden, the street and the open window, not the room with the windows shut.

So **every dB figure derived from this raster errs quiet**, unevenly, and most at the smaller
airports. This affects the contour overlay on the consumer map and the prototype's published
readings as well as this tier — see `AUDIT_REPORT.md` A-0804-2. It is one more reason the raster
tier stays quarantined, and it cannot be corrected by re-banding: the fix is DEFRA Round 5
(~2027), which should map a representative year, or a non-DEFRA source. **Do not apply an
estimated correction factor** — inventing a multiplier is the failure mode this project has
already had to undo twice.

**Declared limitation — saturation at the loud end.** Everything at or above 63 dB reads 0.0, so
the loudest **348 covered postcodes (1.8% of covered, 0.19% of London)** cannot be told apart:
Bedfont at 72.97 dB and a postcode at 63.1 dB both score 0.0. This is the mirror of the defect it
replaces — at the other end, affecting 1.8% rather than 80.4%, and only among postcodes already
in the worst category. Erring loud is the safe direction for a noise product, so it is accepted
and disclosed rather than tuned away.

> **Why 348 and not 334.** A review on 2026-08-04 found this section and the `lden_db_to_quiet`
> docstring giving two different counts, and assumed one was a mistranscription. Neither was:
> **334** postcodes sit at or above the 63 dB floor, while **348** actually return 0.0, because
> the curve rounds to one decimal and anything from about **62.91 dB** upward rounds down to
> zero. Fourteen postcodes therefore read 0.0 without being at the floor. Since this limitation is
> about what a caller can distinguish, 348 is the correct figure and both surfaces now use it. The
> London proportion was also corrected from 0.18% to **0.19%** — 0.18% was the share for 334.

**Population (one-time batch):**
- The `scripts/load_defra_raster.py` script downloads the DEFRA GeoTIFF (~500 MB, free OGL) and the ONS NSPL postcode lat/lon table, then samples the raster at every UK postcode centroid and writes (postcode, ldenDb) tuples to DynamoDB.
- Estimated runtime: ~1 hour for ~1.7M UK postcodes at DynamoDB on-demand write throughput.
- One-time cost: a few pounds in DynamoDB write capacity + S3 for the GeoTIFF caching.
- Refresh cadence: every 5 years (next DEFRA Round 5 publication, ~2027).

**Forward compatibility:** the Lambda code path checks the raster table first and silently falls back to v3.0 Haversine when the table is empty or missing. This means the API works identically whether or not the raster data has been loaded; loading the raster automatically upgrades quiet scores from `'postcode'` resolution to `'raster'` resolution without any API change.

**Why we're not loading it now:** the data load is a one-shot ops task (~1 hour) that needs to be run from a machine with the GeoTIFF downloaded locally. It's deferred until the validation work in §12 (independent measured-noise validation) catches up, there's no point ramping up to gold-standard precision before validating the existing tier against ground truth.

#### Liveability sub-weight rationale (35/30/25/10)

The four weights are an editorial decision informed by UK home-buyer priority research:
- **Schools (35%)**: consistently the top-cited factor in family-buyer decisions per Rightmove and Zoopla buyer-survey data; affects long-term outcomes for households with children.
- **Crime (30%)**: closely behind schools as a reported priority; affects all household types.
- **Transport (25%)**: especially weighted in London where commute time materially affects quality of life.
- **Healthcare (10%)**: important but lower-variance across the geography (see above).

**The 35/30/25/10 split is editorial, not derived from a single survey.** It reflects the product team's assessment that schools and crime should dominate, with transport meaningful and healthcare a smaller modifier. **Customers wanting different sub-weights can override at the score-component level via the `?weights=` parameter** (which redistributes weight across `quiet`, `afford`, `growth`, `live`); a future API version may expose direct sub-weight overrides for `live`.

## 5. Combining the components

The five components are combined with persona weights:

```
score = w.quiet × quiet + w.afford × afford + w.growth × growth
      + w.live  × live  + w.env    × env
```

**`env` was missing from this formula until 2026-08-31**, from the day the
component shipped in v3.9. The line above said "five components" and then summed
four, while §5.1 directly below it already listed `env: 0.14` — so the document
contradicted itself across eight lines, and **the half a customer executes was
the wrong half**. §5 is the reproduction procedure a B2B audit runs, and env is
0.14 of six personas and 0.18 of `family` and `laterlife`, so every borough in
every city reproduced ~14–18% wrong.

**A component that is absent is dropped, and the survivors are rescaled** — the
weights are not simply treated as zero. `calc_score` builds the parts it has,
sums their weights, and divides through:

```
effective[k] = w[k] / Σ w[present]
score        = Σ (component[k] × effective[k])
```

With every component present the persona rows sum to 1.00 and the rescale is a
no-op. It matters for New York (no `env` — no UK environmental coverage) and for
Cardiff (below the two-input `env` floor), where the remaining components carry
the whole score. **A reproduction that treats a missing component as 0.0 rather
than dropping it will under-report those boroughs**, because it divides by a
weight total that includes something never measured.

### 5.1 Default persona, balanced

```
balanced = { quiet: 0.32, afford: 0.27, growth: 0.00, live: 0.27, env: 0.14 }
```

**Why these defaults?**
- **Quiet 32%**, prominent because Underflight's distinctive contribution to the property-data landscape is noise awareness; existing tools (Hometrack, Sprift, Rightmove) underweight noise, so we lead with it.
- **Affordability 27%**, material to most buyers but not dominant.
- **Growth 0%** as of v3.3 — see below. Weighted only for `investor`.
- **Liveability 27%**, composite of multiple factors, each individually important.
- **Environment 14%** since v3.9 — air quality, road noise and flood risk. See §5.2 for why `family` and `laterlife` carry 0.18 instead.

*(These four read 38/31/0/31 until 2026-08-31 — the pre-v3.9 figures, left
behind when env took 0.14 out of each of the others in proportion. They
contradicted the `balanced` dict printed immediately above them.)*

**Why growth carries no weight outside `investor` (v3.3).** In the 2026-Q1 to 2026-Q2 refresh, growth accounted for **87% of all score movement** across the 33 London boroughs; excluding it, the largest change anywhere was 0.62 points. Nothing physical about those places had changed — the same flight paths, schools and crime rates — yet headline scores moved by up to 1.6 points on a single market series.

The other three components describe durable attributes *of a place*. Price growth is a mean-reverting time-series *about the market*: it is revised, it reverses, and (as §4.3 already acknowledged) past growth does not predict future returns. Averaging it into a score users read as a property's quality implied a commensurability that does not hold, and let market noise churn a number that should be stable when nothing about the property has changed.

The component is still computed and still published, so `investor` weights it at 0.40 — expected return is genuinely the question that persona asks — and every response reports growth movement even where it carries no weight, rather than letting it disappear silently.

**This is an editorial choice.** It is not derived from a regression against home-buyer outcomes (we don't have that data); it reflects the product team's positioning. Customers with different priors should use a persona preset or `?weights=` override.

**What the API publishes in `weights` is the APPLIED table, not the nominal one
above (changed 2026-09-09).** The two differ only where a component could not be
computed: the engine drops it and rescales the survivors in proportion, so
Brooklyn — which has no `env` — is scored under
`{quiet: 0.372093, afford: 0.313953, growth: 0.0, live: 0.313953}` rather than
the `balanced` row printed above. Publishing the applied table is what makes
`sum(components x weights) == score` true on **every** borough rather than only
on the complete ones.

Until that date the response returned the nominal row while the engine scored
with the rescaled one, so the published arithmetic did not reach the published
number wherever a component was missing — **Brooklyn summed to 3.9 against a
published 4.5, Cardiff 5.4 against 6.3**, worst case 1.518 points over all 792
persona-borough combinations. The nominal rows remain documented here, where
they are a *definition*; they are no longer offered as a reproduction aid.

**The two tables are identical for every complete borough**, which is 720 of the
792 combinations — the applied values are rounded to 6dp precisely so a complete
set publishes the declared `0.32`, not the `0.32000000000000006` that dividing
through a total of 0.9999999999999999 produces.

### 5.2 Persona presets

The eight named personas reflect typical buyer-segment priorities. Each is documented openly so customers can decide whether the preset matches their use case.

**As of v3.9, `env` is 0.14 for six personas and 0.18 for `family` and `laterlife`, and v4.0 left every one of those untouched** - it re-composed the component, not the top-level split. Those two are the only persona weights in this document anchored on an **external health source** rather than on buyer-priority research: WHO and COMEAP both identify children and older adults as air-pollution sensitivity groups, and those two personas map onto that list without interpretation. The other six have no group-specific basis and stay at the baseline - a weight that differs without a published group behind it is an opinion wearing a number. The extra 0.04 came from each of those personas' own remaining weights in proportion, so `family` stays liveability-led and `laterlife` quiet-led.

**The 0.14 baseline itself** was taken by multiplying each persona's other weights by 0.86 and rounding to 2dp, so relative emphasis among the remaining components is unchanged - the same proportional redistribution v3.3 used when it removed growth. Two rows rounded to 1.01 and were corrected by taking 0.01 off the single weight nearest its rounding boundary (`balanced` quiet 0.33 -> 0.32; `laterlife` live 0.34 -> 0.33). Every row sums to exactly 1.00, which `test_every_persona_sums_to_one` now asserts.

`env` is **uniform across personas on purpose.** Varying it - a family or later-life buyer weighting air quality higher on health grounds - is defensible, but it is a claim about PEOPLE rather than about data, and it should be made deliberately rather than alongside the component's introduction. Open follow-up.

**As of v3.3, `investor` is the only persona weighting growth.** Where growth previously carried weight, that weight was redistributed across the persona's remaining three components *in proportion*, so each preset's relative emphasis is unchanged. `renter` already carried 0.00 on the same reasoning (no selling event); v3.3 generalises it.

| Persona | quiet | afford | growth | live | **env** | Rationale |
|---|---|---|---|---|---|---|
| `balanced` | 0.32 | 0.27 | 0.00 | 0.27 | **0.14** | Default; no specific buyer profile. Growth dropped in v3.3 |
| `family` | 0.18 | 0.18 | 0.00 | 0.46 | **0.18** | Schools dominate; safety and day-to-day liveability matter most. Informed by general buyer-priority research from Rightmove, Zoopla, and RICS publications, which consistently identify schools and safety as primary factors for family buyers. |
| `investor` | 0.09 | 0.26 | 0.34 | 0.17 | **0.14** | Capital growth potential and entry price are primary; quality factors discount-driven not lifestyle-driven. |
| `firsttime` | 0.16 | 0.43 | 0.00 | 0.27 | **0.14** | Affordability dominates first-time-buyer constraints; remaining factors moderately weighted. |
| `quietlife` | 0.48 | 0.19 | 0.00 | 0.19 | **0.14** | Specialist preset for buyers explicitly prioritising peace; weighted heavily on quiet at the expense of growth. |
| `renter` | 0.26 | 0.30 | 0.00 | 0.30 | **0.14** | No selling event so growth is irrelevant; affordability and liveability share weight with quiet. |
| `commuter` | 0.21 | 0.30 | 0.00 | 0.35 | **0.14** | Transport-led, price-sensitive; liveability captures schools/transport/healthcare composite. |
| `laterlife` | 0.36 | 0.14 | 0.00 | 0.32 | **0.18** | Cash buyer prioritising peace and healthcare access; growth de-emphasised. (Renamed from `downsizer` in Wave 12.10.) |

**Family persona ratio ~50% on `live` is the largest deviation from balanced**, reflecting that family-segment research consistently shows schools-and-safety as the dominant decision factor. The other personas are smaller deviations that nudge the default in a direction without departing from sensible bounds.

### 5.3 Custom weights

The API accepts `?weights=quiet:W,afford:X,growth:Y,live:Z` where the four values must sum to 1.0 (within ±0.01 tolerance). **An invalid set returns HTTP 400**, with the reason and a `weightsKeys` object; it does NOT fall back to the persona preset. Corrected 2026-09-07 - this said "invalid sums silently fall back", which is the one documented behaviour in this section that breaks a client at runtime, since a caller sending a bad weight string gets an error rather than a score. A fifth key, `env`, is also accepted since v3.9. The response indicates `persona: "custom"` when a valid override is applied.

### 5.4 Rounding policy

Display values in the response are rounded to one decimal place for components and the headline score. Multiplying displayed (rounded) component values by their displayed weights will not exactly reproduce the displayed score; the bound on that residual is stated in §6.

**What is and is not rounded before the weighted sum (corrected 2026-09-13, audit I5).** This section used to say "internal computation uses unrounded floating-point values ... rounded once at the end", and that is true of three of the five components, not five. `quiet`, `afford` and `growth` enter the weighted sum unrounded. `live` and `env` are themselves composites - `get_live_score()` and `get_env_score()` each return their weighted sub-total **rounded to one decimal place**, because that is the precision at which they are published - and it is the rounded value that enters the headline sum, which is then rounded once more. Measured across all 792 persona-borough combinations, leaving the two composites unrounded would move **65 headline scores by 0.1**, so the distinction is real. The site computes the same way, so site and API agree; only this sentence was wrong. The residual bound in §6 was measured against the engine as it is, so it stands.

## 6. Worked example

A real end-to-end calculation at **methodology v5.1**, using `SW11 1AA`
(Battersea, in the London Borough of Wandsworth). Every figure below was taken
from the live API on 2026-09-07 and re-derived from the engine; the growth
working and the persona table were re-derived for v5.1 on 2026-09-15, and every
price, growth and score figure again at the September 2026 HPI roll (2026-11-18) and
the October 2026 roll (2026-12-16).

> **This section is now GATED.** `scripts/check_worked_example.py` re-derives
> every number here from `backend/lambdas/score/app.py` and fails if any of them
> drifts. That gate exists because this example has broken its own
> reproducibility claim **three times** - twice on 2026-08-03, and again between
> v3.2 and v4.0, during which it asserted `quiet: 5.0` and a total of `6.4`
> while the API returned `6.4` and `6.7`. The two figures were transposed, every
> borough input beside them was stale, and the section still ended with "the
> methodology is reproducible against the live API".
>
> An example that a reader executes is a claim like any other. Prose cannot hold
> it current; a check can.

### Step 1, Postcode resolution

```
GET /v1/score?postcode=SW11+1AA

resolved -> Wandsworth, London
context.quietResolution: "raster"
```

Resolution is tiered: the local ONS NSPL table answers first, with
`api.postcodes.io` as the fallback (see §7). The response's `sources` array
names whichever actually answered, so provenance follows the tier that ran.

### Step 2, Borough inputs

Wandsworth's scored inputs, as `CITIES['london']['boroughs']['Wandsworth']`
holds them:

```
avgPrice:             683911      # HM Land Registry UK HPI, 2026-10 vintage
trend:                -4.7        # annualised %, same source (nominal)
trendReal:            -8.1        # v5.1: after CPIH of 3.7% for October 2026 (ONS L55O)
p8:                   0.49        # DfE Key Stage 4 Progress 8, 2023/24 Revised
crimeRate:            76.6        # ONS Table C4, offences per 1,000 (year ending June 2026)
transport:            'good'      # NaPTAN, share of postcodes within 800 m
healthcare:           'excellent' # NHS ODS, GP practices within 500 m
airQualityWhoRatio:   1.76        # DEFRA CMAQ-Urban 2025, worse of NO2/PM2.5 vs WHO 2021
roadNoiseAboveWhoPct: 61.2        # DEFRA Round 4 road Lden, share over 53 dB
floodMediumOrHighPct: 2.08        # EA RoFRS, share at Medium-or-High
impact:               'moderate'  # borough aircraft band, reported not scored here
```

### Step 3, The five components

**Quiet = 6.4, and it is MEASURED, not derived.** `quietResolution` is
`raster`: DEFRA sampled aircraft Lden at this postcode, so the score comes from
that reading through the ramp in §4.5. It is **not** reproducible from the
flight-path geometry in this document, and it should not be - the geometry tier
exists to stand in for the raster where the raster has no coverage. The field
that tells you which ran is `context.quietResolution`, and `coverage.quiet`
carries `measuredAtLocation: true` here, meaning READ AT this postcode rather than estimated or averaged: DEFRA's map is itself modelled, not a microphone reading.

> Earlier editions of this section hand-derived `quiet` from distance to
> airports and got a different number every time the raster's coverage grew.
> That was the mechanism behind two of the three corrections. **Check
> `quietResolution` before hand-deriving quiet for any postcode.**

**Affordability = 0.1.** Log scale against the NATIONAL price band (§4.2) since
methodology v5.0, not the London cohort: the 5th and 95th percentiles of all 97
borough medians in the sterling pool, `p5 = 161,589`, `p95 = 691,182`:

```
afford = ln(691,182 / 683,911) / ln(691,182 / 161,589) x 10
       = 0.01058 / 1.45334 x 10
       = 0.0728...
       -> 0.1
```

(The pool grew from 94 to 97 on 2026-09-27, when Greater Norwich joined the API.
It moved both anchors - p5 158,435 -> 159,100, p95 720,241 -> 716,131 - and
Wandsworth's affordability then stayed 0.3. A new city always moves the national
band; that is the anchor doing what §4.2 says.)

This is the figure that moves most at v5.0, and the direction is the point.
Wandsworth's GBP 683,911 is mid-table among 33 London boroughs and under the
old within-city scale scored **6.5**; it sits just under the national 95th
percentile and scores **0.1**. Nothing about Wandsworth changed - it is now
priced against the country rather than against its neighbours. Its within-city
standing is published separately as `context.priceRankInCity`, which for
Wandsworth is 28 of 33.

(At the June 2026 vintage this read 0.4 from GBP 680,105 against a band of
158,231 to 717,369. Both the price and the band moved at the July roll, which
is what a national anchor means: every borough's affordability depends on every
other borough's price, so a vintage roll moves the whole table, not the seven
boroughs whose own price moved most. At the July vintage it read 0.3 from GBP
686,076 against 159,100 to 716,131; the August roll raised Wandsworth 1.2% and
the band's top 2.3%, so the figure rose 0.285 -> 0.350 and still published 0.3.
The September roll lowered Wandsworth 0.3% and the band's top 4.4%, to within
1.2% of Wandsworth's own price, so the figure fell 0.350 -> 0.079 and publishes 0.1.
The October roll lowered Wandsworth 1.2% and the band's top 1.3%, and raised its foot
1.4%, so the figure fell 0.079 -> 0.073 and still publishes 0.1.)

**Growth = 3.0.** Real-terms trend first (§4.3): `((1 − 0.047) / (1 + 0.037) − 1) × 100 = −8.10 → −8.1`.
Then the dual anchor against the STERLING POOL's REAL-terms extremes (§4.3,
methodology v5.2 - every one of the 97 boroughs in the pool, not the London
cohort): `min = -20.6` (Westminster), `max = 5.1` (Hartlepool, Teesside);
Wandsworth is falling, so it is scaled against the steepest fall:

```
growth = 5 - (-8.1 / -20.6) x 5
       = 5 - 1.966
       = 3.034
       -> 3.0
```

Westminster is both London's and the pool's steepest faller, so for a
falling London borough v5.2 changes nothing in this arithmetic; a RISING London
borough is scaled against Hartlepool's +5.1% rather than London's own leader,
and so is a rising borough in Manchester or Bristol - which is the point (§4.3).
The within-city standing is published beside the score as
`context.growthRankInCity`, 23 of 33 for Wandsworth.

(Nominal, this would be 3.7 from −4.7% against a nominal pool of −17.7 to
+9.0. The 0.6 of a point the borough loses (3.67 to 3.03) is inflation. Wandsworth's own real trend did
not move between July and August (−8.3% both); its growth fell 3.2 -> 2.6
because the fall it is scaled against eased, Westminster's −23.1% giving way
to the City of London's −17.3%. In September it fell to −8.5% and its growth
ROSE 2.6 -> 3.0, because Westminster, at −21.3%, is the steepest fall again. In October it eased to
−8.1% and Westminster to −20.6%, so growth held at 3.0 (3.005 -> 3.034). At the June vintage, under the London cohort,
the real figure was 3.6, from −7.8% against −27.4 to +1.5.)

Growth carries **weight 0.00** in every persona but `investor` (§5.1), so it
does not move this score at all. It is still published, because a reader
comparing quarters needs it.

**Liveability = 7.8.** Sub-scores, weighted schools 0.35 / crime 0.30 /
transport 0.25 / healthcare 0.10:

```
schools     p8 0.49          -> 7.45   (§4.4, anchored on the DfE 0.0 average)
crime       76.6 per 1,000   -> 8.23   (§4.4)
transport   'good'           -> 7      (TRANSPORT_SCORE)
healthcare  'excellent'      -> 10     (HEALTH_SCORE)

live = 7.45 x 0.35 + 8.23 x 0.30 + 7 x 0.25 + 10 x 0.10
     = 2.6075 + 2.469 + 1.750 + 1.000
     = 7.8265
     -> 7.8
```

**Environment = 6.3.** Air quality 0.45 / road noise 0.35 / flood 0.20 (§4.7),
each anchored on a published threshold:

```
air quality  ratio 1.76 vs WHO 2021    -> 7.467
road noise   61.2% over WHO 53 dB Lden -> 3.880
flood        2.08% at Medium-or-High   -> 7.920

env = 7.467 x 0.45 + 3.880 x 0.35 + 7.920 x 0.20
    = 3.360 + 1.358 + 1.584
    = 6.302
    -> 6.3
```

> The road share moved on the **November 2026 NSPL roll** (2026-12-28): 58.3 -> 61.2, so `env` fell 6.404 -> 6.302 and
> the score held at 5.1. Homes did not move: ONS re-placed one point shared by 178 Nine Elms PO boxes by 187 m, from
> 52.5 to 60.1 dB. Without large users the share is 60.3 on August's edition and 60.4 on November's. Road, flood, air and
> transport shares still count large users (only the planes figures leave them out).

> Air quality moved again on the **roll to DEFRA's CMAQ-Urban 2025** (2026-12-01): DEFRA replaced its PCM model with
> CMAQ-Urban for the 2025 year (§20). Wandsworth's ratio fell 1.89 -> 1.76 (NO2 18.9 -> 15.8 ug/m3, PM2.5 8.9 -> 8.8),
> so `env` rose 6.209 -> 6.404 and the score 5.0 -> 5.1. The method did not change; the model behind the input did.

> Air quality moved on the **DEFRA PCM 2022 -> 2024 roll** (2026-10-01): the
> ratio fell 2.27 -> 1.89 as background NO2 and PM2.5 fell, so `env` rose
> 5.6 -> 6.2 and the score 5.0 -> 5.1. The method did not change.

> The road and flood shares here moved on the **August 2026 NSPL roll**
> (2026-09-10): 58.7 -> 58.8 and 2.14 -> 2.11, from 72,554 postcode positions
> refined by a median of 20.5 m. Neither `env` nor the score moved. An
> auditor reproducing from the February 2026 edition of this section will
> land 0.003 away on `env` and on the same published figures.

> They moved again on **2026-10-12**, when every postcode came to be sampled at
> ONS's own grid reference instead of a re-projection of its lat/long (§7.1):
> 58.8 -> 58.3 and 2.11 -> 2.08. `env` went 6.185 -> 6.209; neither it nor the
> score moved at the published precision.

### Step 4, Score combination (balanced persona, v5.0)

Balanced weights are `quiet 0.32 / afford 0.27 / growth 0.00 / live 0.27 /
env 0.14`:

```
score = 6.4 x 0.32 + 0.1 x 0.27 + 3.0 x 0.00 + 7.8 x 0.27 + 6.3 x 0.14
      = 2.048 + 0.027 + 0.000 + 2.106 + 0.882
      = 5.063
      -> 5.1
```

Since v4.0's 6.7, affordability has taken 1.7 points (6.5 -> 0.1): Wandsworth
is now priced against the country instead of against the other 32 London
boroughs. The October 2026 air-quality roll gave 0.1 back. (The July 2026 roll moved affordability
0.4 -> 0.3 and growth 3.6 -> 3.2; the total held at 5.0 because growth carries
no weight here and 0.027 of affordability did not cross a rounding boundary.
The August 2026 roll moved growth 3.2 -> 2.6 and the total not at all. The October 2026 crime roll, ONS
year ending June 2026, moved Wandsworth's rate 76.4 -> 76.6 and its crime sub-score 8.24 -> 8.23;
liveability stayed 7.8. The September 2026 roll moved affordability 0.3 -> 0.1 and the total
5.1 -> 5.0: the engine weights the unrounded 0.079, so the total is 5.043. The December 2026 air roll, to DEFRA's
CMAQ-Urban 2025, moved `env` 6.209 -> 6.404, and the engine's unrounded total 5.043 -> 5.070: 5.1 again.
The October 2026 HPI roll moved affordability 0.079 -> 0.073 and left the unrounded total at 5.0696: 5.1 still.
The November 2026 NSPL roll moved `env` 6.404 -> 6.302 and the unrounded total to 5.0554: 5.1 still.)

### Step 5, Verification against the live API

```
GET /v1/score?postcode=SW11+1AA
-> {
     "score": 5.1,
     "components": { "quiet": 6.4, "afford": 0.1, "growth": 3.0,
                     "live": 7.8, "env": 6.3 },
     "weights":    { "quiet": 0.32, "afford": 0.27, "growth": 0.00,
                     "live": 0.27, "env": 0.14 },
     "context": {
       "avgPriceGbp": 683911,
       "priceTrendPct": -4.7,
       "priceTrendRealPct": -8.1,
       "inflationPct": 3.7,
       "growthBasis": "real",
       "priceRankInCity": { "rank": 28, "of": 33 },
       "noiseImpactBand": "moderate",
       "quietResolution": "raster",
       "liveResolution": "measured",
       "environmentResolution": "measured"
     },
     "methodologyVersion": "5.7"
   }
```

The hand calculation reproduces the published score exactly. Four of the five
components are reproducible from this document alone; `quiet` is a DEFRA
measurement and is reproducible only against the raster, which is what
`quietResolution` exists to tell you.

**Where a component is absent** - New York has no `environment`, Cardiff falls
below its two-input floor - the engine **drops it and rescales the survivors**
rather than treating it as zero. **Since 2026-09-09 the `weights` field reports
the APPLIED (rescaled) weights**, so `sum(components x weights)` reproduces
`score` on every borough, including those. It previously reported the persona's
NOMINAL row, which for those boroughs did not reach the published number -
Brooklyn `balanced` summed to 3.9 against a published 4.5, worst case 1.518
points. See §5.1.

**Reproduction is exact to the last published digit, not to the bit.**
`components` are published rounded to 1dp while the engine weights them
unrounded, so the sum can sit up to **0.1** from `score` - 0.05 for component
rounding and 0.05 for rounding the total. Measured across all 792
persona-borough combinations, the worst residual is **under 0.08** (0.0721 as
measured against the weights as published, which are rounded to 6dp). This is the same
limitation `roundingResidual` reports for `attribution`, and it is not fixed by
publishing weights to more decimal places: measured, the residual is identical
at 3dp and 6dp, because what remains is component rounding rather than weight
precision. **Making it exact would mean computing `score` from the rounded
components**, which would move 43 of the 792 published scores by 0.1 and round
every component before weighting where the engine currently rounds only the
two composites (§5.4) - a published-number change, and therefore a decision
rather than a fix. (This said "round twice where the engine rounds once" until
2026-09-13; the engine rounds `live` and `env` before weighting and the total
after, so the honest contrast is three unrounded inputs against five.)

### Comparison: same postcode, every persona

All eight re-derived from the engine at the October 2026 roll (2026-12-16),
with the live raster reading for `quiet`, and each reproduces from the
components above under its own weights (recomputed at the November 2026 NSPL
roll, 2026-12-28, with `env` at 6.302: no row changes):

| Persona | q / a / g / l / e | Score | Why it differs |
|---|---|---|---|
| `balanced` | 0.32 / 0.27 / 0.00 / 0.27 / 0.14 | **5.1** | Default |
| `commuter` | 0.21 / 0.30 / 0.00 / 0.35 / 0.14 | **5.0** | Liveability at 0.35 offsets the 0.30 on a 0.1 affordability |
| `family` | 0.18 / 0.18 / 0.00 / 0.46 / 0.18 | **5.9** | Second highest: liveability at 0.46, and excellent healthcare |
| `firsttime` | 0.16 / 0.43 / 0.00 / 0.27 / 0.14 | **4.1** | Affordability at 0.43, and 0.1 is all but the national floor |
| `investor` | 0.09 / 0.26 / 0.34 / 0.17 / 0.14 | **3.8** | Lowest: the only persona weighting growth, and the real trend is -8.1% |
| `laterlife` | 0.36 / 0.14 / 0.00 / 0.32 / 0.18 | **6.0** | Highest: quiet-leaning and the lightest affordability weight |
| `quietlife` | 0.48 / 0.19 / 0.00 / 0.19 / 0.14 | **5.5** | Nearly half the weight on a 6.4 |
| `renter` | 0.26 / 0.30 / 0.00 / 0.30 / 0.14 | **4.9** | Sits between firsttime and balanced |

> This table was stale from v5.0 (2026-09-09) until 2026-09-15: it still carried the pre-v5.0 within-city affordability of 6.5, so every row was about 1.7 too high while the block above it said 5.0. Re-derived from the engine's own rounding with the five components above; it is not yet gated. It was stale again from the 2026-10-01 air-quality roll (+0.1 on seven rows; `balanced` read 5.0 beside step 4's 5.1) until the August roll re-derived all eight. Its closing line said "1.2 points" from before v5.0 until 2026-11-18; the spread was 2.3 at August. It was stale a third time from the 2026-12-01 air roll (`balanced` read 5.0 beside step 4's 5.1) until the October roll re-derived all eight; four rows rose 0.1 across the two rolls.

The spread is **2.2 points on one postcode**, entirely from weighting. That is
the persona system doing its job, and it is why a single headline number is
always published alongside the weights that produced it.

## 7. Data sources

| Source | Purpose | Licence | Refresh cadence |
|---|---|---|---|
| **DEFRA Strategic Noise Mapping (Round 4, 2022)** | **Aircraft** Lden contours for England, scored in `quiet`. The **road** Lden surface is published in the same round; it drives the consumer-site road-noise overlay, the `roadNoise` borough band, and — since methodology v4.0 (2026-08-29) — **0.35 of the `environment` component**, via the share of postcodes over the WHO 53 dB Lden guideline. It does not enter `quiet`. See §4.7 and §7.1 | Open Government Licence v3.0 | 5-yearly (next: 2027) |
| **DEFRA background pollution maps (CMAQ-Urban model, 2025 annual mean, 1 km grid; PCM until 2024)** | NO₂ and PM2.5 concentrations behind the `airQuality` borough band and the `/v1/environment` measurements. **Not** the Daily Air Quality Index, which is a daily station reading and describes today's weather as much as the place | Open Government Licence v3.0 | Annual |
| **HM Land Registry Price Paid Data** | Historic sold prices at postcode resolution | Open Government Licence v3.0 | Monthly |
| **ONS CPIH, 12-month rate, all items** (series L55O, dataset MM23) | Deflates the HPI trend to real terms for the `growth` component, since v5.1. One value per vintage month, held in the engine (`CPIH_12M_PCT`) and compared against the ONS series by `build_hpi_prices.py --check` | Open Government Licence v3.0 | Monthly, rolled with the HPI vintage |
| **MHCLG Energy Performance Certificates** (new "Get energy performance of buildings data" service from 2026-05-30) | Per-property EPC bands | Open Government Licence v3.0 | Quarterly |
| **MHCLG Energy Performance of Buildings Register, full domestic file** | `context.epcDistribution`: the latest certificate per home in ten years, counted per council by band and tenure (§4.9). Context, not scored | Open Government Licence v3.0 | The file monthly; counted when we choose to roll it |
| **TfL Open Data** | Transport accessibility, station and live line status | TfL Open Data terms, commercial use permitted with attribution | Real-time |
| **OpenStreetMap, via the Overpass API** (`overpass-api.de`, FOSSGIS e.V.) | GP, pharmacy and hospital proximity for the `live` component | Data under **ODbL 1.0** (share-alike, *not* OGL) — attribution required. Service provided best-effort with no SLA | Continuous (community-maintained) |
| **ONS** | Population estimates, boundary geometry | Open Government Licence v3.0 + OS Open Licence | Annual |
| **ONS, *Crime in England and Wales*, Police Force Area data tables, Table C4** | Borough-level offence rate per 1,000 residents, on mid-2024 population | Open Government Licence v3.0 | Quarterly release; year ending March 2026 in use |
| **Department for Education, Key Stage 4 Progress 8** | School quality, intake-adjusted, at local-authority level | Open Government Licence v3.0 | Annual — **2023/24 since 2026-08-27**, and it IS the terminal vintage until 2026/27 publishes (§4.4). The earlier claim that *2022/23* was terminal was one year early |
| **HM Land Registry House Price Index (HPI)** | Affordability cohort scaling and the growth trend. Distinct from Price Paid Data above, which serves the sold-price panel | Open Government Licence v3.0 | Monthly |
| **postcodes.io** | UK postcode → administrative-district resolution | Open Government Licence v3.0 (data) | Quarterly |

> **Corrected 2026-08-04.** This table credited **three suppliers the engine no longer uses, and
> one it never used**:
>
> - *"NHS Service Search API — provided by NHS Digital"*. **Nothing calls NHS Digital.**
>   `backend/lambdas/nhs/app.py` makes exactly one outbound request, to the **OpenStreetMap
>   Overpass API**. The `www.nhs.uk` URLs in that file are link targets placed in the response
>   body, never fetched. The licence was wrong as well as the supplier: OSM is **ODbL**, a
>   share-alike licence, not OGL — the same mislabelling audit finding 33 flagged on the privacy
>   page.
> - *"Home Office crime statistics"* — re-sourced to **ONS Table C4** in v3.5 (2026-08-02).
> - *"Department for Education / Ofsted school ratings"* — Ofsted single-word grades were
>   abolished in September 2024 and the bands were found to be editorial; replaced by **DfE
>   Progress 8** in v3.5.
>
> **HM Land Registry HPI** was missing entirely, despite driving both `afford` and `growth` —
> the table listed only Price Paid Data, which serves the sold-price panel. This is the table a
> diligence process starts from, so a supplier list that is three-quarters out of date on the
> `live` component is a procurement problem, not a tidiness one.

### 7.4 The aircraft ladder is scaled per airport (v3.8, 2026-08-11)

Outside London and New York, a borough's aircraft `impact` band is estimated
(New York's five are derived from its fitted estimate since v5.6, §4) from runway geometry: distance from the borough centroid to the airport, and to
the extended runway centreline where approaches actually run. The distance
ladder itself (`severe` under 6 km, `high` under 10, `moderate` under 16,
`low-moderate` under 25) is calibrated on **Heathrow**, because London is the
only city where we hold measured contours dense enough to fit one.

Until 2026-08-11 that ladder was applied to every airport **unweighted**. The
geometry was right and the premise was not: it asserted that every airport was
Heathrow-sized. The clearest consequence was **Stockton-on-Tees published as
`severe`, the same band as Hounslow**, from an airport handling 173,006
passengers a year against Heathrow's 83.9 million.

**Each airport's ladder is now scaled by its own noise footprint as DEFRA maps it.** The
scale is the area above **55 dB Lden** in that airport's DEFRA Round 4 surface,
expressed as an equivalent radius (`sqrt(area/pi)`) and divided by Heathrow's:

| Airport | 55 dB area | Equivalent radius | Scale |
|---|---|---|---|
| Heathrow | 75.6 km² | 4.91 km | 1.000 |
| Stansted | 41.6 km² | 3.64 km | 0.741 |
| East Midlands | 37.6 km² | 3.46 km | 0.705 |
| Manchester | 26.3 km² | 2.89 km | 0.589 |
| Luton | 22.6 km² | 2.69 km | 0.547 |
| Gatwick | 17.0 km² | 2.33 km | 0.475 |
| Birmingham | 15.3 km² | 2.20 km | 0.449 |
| Bristol | 10.0 km² | 1.79 km | 0.365 |
| Newcastle | 9.1 km² | 1.70 km | 0.346 |
| Liverpool | 7.3 km² | 1.53 km | 0.312 |
| Leeds Bradford | 5.7 km² | 1.35 km | 0.275 |
| London City | 2.7 km² | 0.93 km | 0.190 |

Heathrow is 1.000 by construction, so **London's bands cannot move**.

**Why not passenger numbers.** That was tried first. It fails twice: it stops
discriminating exactly where these cities sit — Birmingham, Bristol, Newcastle,
Liverpool, Leeds Bradford and East Midlands all collapse onto one value — and it
measures the wrong quantity. **East Midlands has the second-largest footprint of
the twelve on 3.2 million passengers**, because it is a freight hub whose night
movements Lden weights by +10 dB, while **Gatwick is 0.475 on 40.9 million**.
Passengers would have understated EMA roughly twofold.

**The near-field floor.** Scaling every rung moved 29 boroughs and moved all 29
*down*, which flipped the error optimistic — the direction §11 refuses. It put
**Vale of Glamorgan on `low`**, the band for a borough with no airport within
50 km, when Cardiff Airport is inside it; Liverpool and Leeds did the same. So a
borough holding **any part of a published 55 dB contour** is floored at
`moderate`, with distance measured to the borough **polygon** rather than its
centroid so containment reads as 0 km. `moderate` says exposed-but-not-typical,
which is what a borough-wide figure can honestly claim. It is a floor only —
a borough already banded higher keeps its band.

**Airports DEFRA does not map.** Cardiff (CWL) and Teesside (MME) are below the
threshold at which strategic noise mapping applies, so no footprint exists for
them. Their ladders are **floored at the smallest published footprint** (London
City, 0.93 km) rather than extrapolated below it, and their provenance says
`floored ... because this airport is below the threshold DEFRA maps at all`
rather than claiming a measurement.

**Effect on the borough tier.** 31 boroughs across 11 city-regions moved, all
upward, by +0.30 to +1.60. No London or New York borough moved. Reproduce with
`python scripts/build_aircraft_bands.py --check`, which is blocking in preflight
and reads both the site and the Lambda.

#### 7.4.1 The postcode tier carries the same scaling

The borough band is the **fallback**. A postcode query resolves through the
per-postcode Haversine tier of §4.5, which runs its own Heathrow-calibrated
ladder — `<3 km +5, <6 km +4, <10 km +3, <15 km +2, <20 km +1`, plus a +2
major-airport bonus and a flight-corridor term. Correcting the borough band
alone would have left the two tiers **contradicting each other by up to 4.0
points**, with the postcode tier overriding the corrected one: Stockton-on-Tees
`moderate` as a borough and 1.0 at every postcode inside it.

**Every distance in that tier is now divided by its airport's scale before being
laddered**, so each threshold is read in *Heathrow-equivalent kilometres*. This
applies per corridor as well as per airport — an approach into London City is no
longer worth the same overhead as one into Heathrow.

**No floor is applied here, and the asymmetry with §7.4 is deliberate.** A
borough is a single centroid, so dividing by 0.19 could push a borough
*containing* an airport out of the top band entirely — hence the near-field
floor. A postcode carries a real distance: a point 500 m from the Teesside
runway is 2.6 effective km and still scores the maximum, so the near field
cannot be erased.

**This was validated against DEFRA rather than argued for.**
`data/aircraft-quiet-london.json` holds raster-derived quiet for **35,352 London
postcodes**. The geometry tier only ever stands in for that raster where it has
no coverage, so the better model is whichever reproduces it more closely:

| | mean absolute error vs DEFRA | mean signed error |
|---|---|---|
| Unscaled (pre-v3.8) | 3.230 | −3.217 |
| Scaled (v3.8) | 1.879 | −1.742 |
| AIP corridors, fitted weight (v5.3) | 1.320 | −0.146 |
| Runway-shaped airport term (v5.5) | **1.032** | **−0.292** |

14,730 postcodes moved closer to DEFRA's value and **20 moved further**. The
signed error stays negative in every row, meaning the model still reads noisier than
DEFRA's maps — the correction moves toward DEFRA's value without crossing to
the optimistic side.

**London moves at postcode level** as a result: 65% of sampled postcodes, mean
+1.75 quiet. Heathrow is unscaled, so this is movement around Gatwick, Stansted,
Luton and above all **London City, whose measured footprint is 2.7 km² against
Heathrow's 75.6**. Within-city discrimination was checked before shipping —
London retains all 11 distinct quiet values across the full 0.0–10.0 range, and
no city collapsed to a single value.

**Site/API parity.** The consumer site computes this tier client-side, so the
scale table and the major-airport registry exist in `index.html` as well as in
the Lambda and are compared by `test_airport_noise_scale_matches_the_site` and
`test_major_airport_registry_matches_the_site`. The second of those was written
after finding that **both client-side ramps hardcoded `JFK` for New York and
`LHR` for everything else**, so the +2 major-airport bonus could not fire in any
of the seven single-airport cities — the site had been scoring them 2 noise
points quieter than `/v1/score` within 15 km of their own airport.

### 7.3 Healthcare, derived nationally (v3.7, 2026-08-11)

**`healthcare` is weighted 0.10 of liveability** and, like transport, existed
for London and New York only. It is now derived for **all 81 boroughs** from the
**NHS Organisation Data Service** register of active GP practices and branch
surgeries (10,173 of them), as the **share of a borough's postcodes within 500 m
of one**.

| Band | Condition |
|---|---|
| `excellent` | >= 3/4 of postcodes within 500 m |
| `good` | >= 1/2 |
| `moderate` | < 1/2 |

Three bands because the scoring table has three; there is no `poor` tier.

**The radius was chosen by measurement, not by taste.** GP surgeries are dense,
so a generous catchment stops discriminating: at 1 km, 68 of 81 boroughs came
out `excellent` and none came out `moderate` - a true statement about GP density
and a useless score input. Measured borough-share range across five radii:
300 m 8.9-58.5, 400 m 17.5-79.6, **500 m 24.0-91.5**, 600 m 30.8-97.5, 800 m
42.8-100.0. 500 m has the widest spread and is the standard
walkable-neighbourhood distance.

**Branch surgeries are included**, because the question is whether a resident
can reach a GP and a branch is a place you can attend.

> **Two accuracy traps, both hit and both recorded in
> `scripts/fetch_nhs_gp_practices.py`.** The ODS role for a GP practice is
> `RO76`; a first attempt used `RO177`, which is PRESCRIBING COST CENTRE - a
> financial construct that also covers hospices, care homes, courts, prisons and
> optometry services. And an English GP practice's PRIMARY role is RO177, so
> `PrimaryRoleId=RO76` returns **zero organisations**: a well-formed query that
> answers 200 and is silently empty. The correct filter is `Roles=RO76`. The
> role codes are asserted against the live role list before each fetch.

**What moved.** 54 of 86 boroughs changed liveability by more than 0.05, mean
0.22 and maximum 0.60 - gentler than v3.6 because healthcare carries 0.10 of the
weight against transport's 0.25. **At v3.7 that took boroughs scoring on all
four liveability inputs from 38 to 78 of 86.**

**Current coverage: 84 of 99 boroughs** (re-counted 2026-08-23 through the
scoring Lambda's own `live_resolution()`, so this figure cannot disagree with the
`context.liveResolution` each API response carries). The 86 became 99 when
Leicester and Teesside shipped on 2026-08-11, hours after v3.7 set the original
number.

The remaining 15 are **partial, never unavailable** - the absent input's weight
is redistributed across the measured ones rather than filled with a placeholder:

| Where | Boroughs | What is absent |
|---|---|---|
| Cardiff | 4 | Progress 8 is an England measure; Wales has none |
| Leicester | 7 of 8 | education is an upper-tier county function, so Progress 8 publishes for Leicestershire rather than for its districts |
| Nottingham | 3 of 4 | the same, for Nottinghamshire - **and** no ONS Table C4 rate at district level, so Broxtowe, Gedling and Rushcliffe are each missing two inputs, not one. `live_resolution()` reports them at `2/4 inputs measured` |
| London | 1 (City of London) | no Progress 8 figure - the City has effectively no state secondary cohort. Its crime rate **is** present (190); see the worked example in §6.4 |

*This sentence read "78 of 86 boroughs now score on all four" until 2026-08-23,
and named only Cardiff and Nottingham as the remainder - omitting Leicester's
seven and the City of London. This document is linked from nine public pages, so
a stale figure here is a claim made to customers.*

### 7.2 Transport, derived nationally (v3.6, 2026-08-11)

**`transport` is a SCORING input, weighted 0.25 of liveability**, and until
v3.6 it existed for London and New York only. London's values were curated and
PTAL-informed; the other cities had none, so their liveability rested on two
inputs of four and the missing weight was redistributed.

It is now derived for **all 81 boroughs** from **NaPTAN**, the Department for
Transport's national public transport access node register, as the **share of a
borough's postcodes within 800 m of a rail, metro or tram access node**. 800 m
is the standard ten-minute-walk planning threshold.

| Band | Condition |
|---|---|
| `excellent` | >= 3/4 of postcodes within 800 m |
| `good` | >= 1/2 |
| `moderate` | >= 1/4 |
| `poor` | < 1/4 |

**Rail, metro and tram only, not bus, and the distinction is load-bearing.**
416,539 of NaPTAN's 435,298 nodes are bus stops. Include them and essentially
every urban postcode falls within 800 m of one, which measures nothing. This is
accessibility to the **high-capacity network** and is described as that.

> **It is NOT PTAL.** PTAL is an all-modes, London-only calculation from
> Transport for London that cannot be reproduced for the other cities. Calling
> this PTAL would be the same overclaim as calling a runway-geometry estimate a
> DEFRA sample, which this document already refuses to do.

**Measured spread across all 81 boroughs:** 9.5% (Coventry) to 100% (City of
London), median 49.8%. The quarter boundaries are round fractions of postcodes,
chosen for being sayable in words rather than fitted; on this cohort they happen
to split it fairly evenly, which is a property of the cohort and not of the
definition.

**What moved.** 52 of 86 scored boroughs changed liveability by more than 0.05,
mean 0.64 and maximum 1.50 (Enfield, +1.50, which the curated table had as
`moderate` against a measured 76.2% within 800 m). London's boroughs mostly rose
and the other cities' mostly fell, because the derived measure says London's
rail access genuinely is better - the curated values had understated London's
outer boroughs and the absent values had let the other cities score on their two
strongest inputs alone.

**Cardiff became scoreable for the first time.** Its four boroughs had only
`crimeRate`, one input, below the two-input floor; with transport they reach two
and now publish a liveability score. They remain API-only for other reasons.

Both holders are written together by `scripts/build_borough_bands.py
--write --write-lambda`, and `tests/test_borough_data_parity.py` fails the build
if they drift.

### 7.1 Borough road-noise and air-quality bands (added 2026-08-11)

> **Superseded in part at v3.9, 2026-08-26 and again at v4.0, 2026-08-29.** Air quality and flood are now
> **scored**, through the `environment` component in §4.7 - but *not through the
> bands described here*. The bands remain display-only; what scores are the
> CONTINUOUS fields derived alongside them, `airQualityWhoRatio` and
> `floodMediumOrHighPct`. The distinction matters: 68.1% of boroughs share the
> modal air band and 63.7% share the modal flood band, so scoring the bands
> would have put two-thirds of the country on one number. Both were removed
> from `plannedComponents` in the same release.
>
> **Road noise did not score at v3.9.** It began scoring at **v4.0** (2026-08-29) as 0.35 of `environment`; at the version this note describes it reached nothing but
> `/v1/environment`, and is scheduled for the v4.0 noise composite.

These three bands drive **map overlays and the borough detail panel only**, and
road noise reaches the score through neither: the per-postcode Lden path in §4.6
is aircraft, not road.

They exist because the alternative was worse than nothing. Until 2026-08-11 the
road-noise, flood and air-quality overlays were **curated for London and New York
and absent for the other seven UK cities** — and absent did not render as absent.
The renderer fell back to `'moderate'` and `'low'`, so every borough of Greater
Manchester, the West Midlands, Merseyside, both Yorkshires, Tyne and Wear and
Bristol was painted a single confident colour for a reading nobody had taken.
London's own values were no better sourced, only better disguised: a hand-written
literal with no script behind it, the same editorial shape as the Ofsted bands
that Progress 8 replaced in v3.5.

Both are now derived for **every** city by `scripts/build_borough_bands.py`, from
published sources, with a `--check` that re-derives and fails on disagreement.

**Sampling.** Each band is measured at the borough's **NSPL postcode centroids**,
not over its area. An area-weighted figure is dominated by whatever is empty —
parks, reservoir, farmland — so it reports the quiet of places nobody lives at.

**Road noise**, from the DEFRA Round 4 road Lden surface for England, banded on
the **share of the borough's postcodes at or above** the WHO 2018 guideline for
road traffic, **53 dB Lden** — the field published as `roadNoiseAboveWhoPct`:

| Band | Condition |
|---|---|
| `high` | ≥ 66.7% of postcodes over 53 dB — two-thirds of postcodes above the WHO guideline |
| `moderate` | 50–66.7% over 53 dB |
| `low` | < 50% over 53 dB |

> **Corrected 2026-08-31.** This table described banding the borough's **median
> Lden** against 53/48 dB. That is not what `road_band()` does and never was: it
> takes the SHARE over 53 dB and cuts at `ROAD_HIGH_SHARE = 200/3` and
> `ROAD_MODERATE_SHARE = 50.0` (`scripts/build_borough_bands.py:168-169, 537`).
> Applying the old rule to `data/borough-extra.json` reproduces the published
> band for only **11 of the 86** boroughs that carry both figures — Hounslow's
> median is 54.8 dB, which the old rule calls `high` while the product publishes
> `moderate`; Hillingdon 52.6 dB, old rule `moderate`, published `low`.
> **87% of the boroughs this table governs were mis-described.**
>
> §4.7 already named the real cut ("the `high` band cut of 66.7%") and the v4.0
> changelog entry in §20 states the share is the scored quantity, so the
> document disagreed with itself in three places. The median survives as
> `roadNoiseLdenMedian` and is **display-only** — §4.7 records why the share is
> the discriminating field (69 distinct values against the median's 41, over an
> interquartile range of 1.7 dB).

The share, not the median, is also what **scores**: `env` ramps
`roadNoiseAboveWhoPct` from 0% (10) to 100% (0). See §4.7.

**Air quality**, from the DEFRA background pollution maps. Each borough's mean
NO₂ and PM2.5 is expressed as a ratio to its **WHO 2021** annual-mean guideline
(NO₂ 10 µg/m³, PM2.5 5 µg/m³) and the **worse of the two** decides the band — the
limiting pollutant, rather than an average of unlike quantities:

| Band | Condition |
|---|---|
| `excellent` | ≤ 1.0× — meets the WHO guideline |
| `good` | ≤ 1.5× |
| `moderate` | ≤ 2.5× |
| `poor` | > 2.5× |

**No band is a percentile or a tertile.** A band defined relative to the other
boroughs cannot return "all of them are loud", which is the answer that would
matter most.

**Every band is cut on the UNROUNDED share, and the figure beside it is
published rounded** - shares to one decimal (flood to two), the air-quality
ratio to two. **A share never prints on a cut it has not reached** (since
2026-12-28): where one decimal would, it is given to two, rounded down. Dudley's
is the only one, `49.95%` over 53 dB with the band `low`: at `50.0%` the map
called it low while the front page's Find areas, which filters on the published
figure, left it out as busy. The air-quality ratio can still print on its cut:
Bury prints `1.50x WHO` with `moderate`, because the ratio is 1.50x and the
`good` cut is `<= 1.5`. Measured 2026-12-28: **1 of 430** band/figure pairs. Banding
from the unrounded share is the same
choice §6 makes for the score - compute at full precision and round ONCE at
publication - and banding from the rounded figure would be the "round twice"
that §6 rejects, moving the effective cut to 49.95%. Reproduce a band from the
unrounded share via `scripts/build_borough_bands.py --check`, not from the
printed figure. (Dudley crossed the line on the August 2026 NSPL roll: 72,554
postcode positions were refined by a median of 20.5 m, and a borough sitting
0.0x% from a cut can change band on that alone. It is the only band that
moved.)

**Coverage is honest in both directions.** A borough with no reading is **not
painted at all** rather than defaulted, the legend title gains a measured
"(NO DATA)" suffix when a layer paints nothing, and `tests/layer-honesty.mjs`
fails if a layer paints a different number of boroughs than hold data.

**Flood risk**, from the Environment Agency's **Risk of Flooding from Rivers and
Sea** (NAFRA2), banded on the share of a borough's postcodes at **Medium or High**
risk — the 1%-annual-chance line, which is also what defines Flood Zone 3 in
planning, so it is the conventional cut rather than one invented here:

| Band | Condition |
|---|---|
| `high` | ≥ 10% of postcodes at Medium or High risk |
| `medium` | ≥ 2% |
| `low` | < 2% |

The EA publishes four classes (High / Medium / Low / Very low) and the map has
three, so they are collapsed **on the planning threshold** rather than averaged.

> **RoFRS is risk AFTER defences, and that is the most likely source of a "your
> data is wrong" challenge.** It is not the Flood Map for Planning, which shows
> the natural floodplain and ignores defences. The two answer different
> questions and disagree most exactly where defences are largest.
>
> Replacing London's curated values moved **18 of its 33 boroughs**, almost all
> in one direction and for one reason: Tower Hamlets, Southwark, Westminster,
> Hammersmith and Fulham, Lambeth and Kensington and Chelsea fall from
> high/medium to **low** because the Thames Barrier and the tidal walls protect
> them, while **Kingston upon Thames rises to `high` (20.0%)** because it sits
> upstream of the Barrier. The curated values had described the floodplain;
> RoFRS describes the likelihood of actually being flooded.
>
> Both readings are legitimate and a conveyancer may want the other one. What is
> **not** legitimate is the previous state, where those bands were hand-assigned
> with no source at all and every borough outside London and New York was
> defaulted to `low`. Residual risk behind a defence is real — the detail panel
> says so in as many words rather than leaving "low" to speak for itself.

**How it is obtained is unusual and worth knowing.** This dataset publishes no
WCS and no WFS, and its postcode-level product is retired, so
`scripts/fetch_ea_flood_risk.py` renders the WMS and decodes the classes back
out. Two things make that safe rather than reckless, and both are enforced:
`format_options=antialias:none` is load-bearing (without it one tile carries
16,289 blended colours instead of 5), and the colour-to-band mapping was
**verified against the service's own `risk_band` attribute by point-in-polygon
containment**, not by reading the legend. `--verify` re-runs that check, and an
unrecognised colour makes the fetch fail rather than silently reclassify.

**Wales is excluded from road noise and flood risk.** The DEFRA and EA coverages
are England's; Natural Resources Wales publishes its own, so Cardiff gets air
quality and neither of the other two rather than silently empty rasters. New
York keeps its curated FEMA-derived flood bands for the same reason.

### Data refresh policy

The API uses an **embedded snapshot** of structural inputs (price band averages, crime rates, school quality categorisations) for the supported boroughs. Price and trend data: **2026-Q4** (October 2026 UK HPI, published 16 December 2026, applied the same day, gated by `build_hpi_prices.py --check --all` going to 0 disagreements across all 13 cities and both holders. October's release is the first to fill the 2026-Q4 key; November's and December's will refresh it in place: HMLR publishes monthly, the comparison is quarterly, so a roll inside a quarter moves the numbers and the month label under the same key). Previous quarter for `?compare=previous`: 2026-Q3 (September, the last month rolled into it, on 2026-11-18), held for all 13 UK cities since 2026-12-18 (London's alone before) as HM Land Registry's own September figures, so every UK city compares and each previous score is anchored on September's whole sterling pool; New York compares at zero change (no quarterly refresh) and the Bay Area declines with `comparisonUnavailable` (no previous figures held). School, crime, transport, healthcare classifications: 2026-Q1, next due at the annual refresh. Refresh policy:

- **Annual full refresh** of school, crime, transport, healthcare classifications, aligned with ONS data publication
- **Quarterly partial refresh** of price and trend data when material movement (≥3% change in cohort min/max) is observed
- **Ad-hoc refresh** on material events (Ofsted rating downgrade, crime statistic restatement, etc.)

For B2B customers, refresh events are announced in the changelog. Any methodology change that materially affects scoring (defined as: any borough's score moving by more than 0.5 points under default weights) gets a **14-day advance notice** via API customer email.

EPC data is fetched on-demand via the live MHCLG service and is therefore always current. Sold price data is fetched on-demand via the Land Registry API.

### Data vintage and refresh strategy

The DEFRA noise data is by far the slowest-refreshing input. This subsection makes the implications explicit for B2B integrators who care about reproducibility and auditability.

**The 5-year DEFRA cycle.** The Environmental Noise Directive obliges Member States (and the UK post-Brexit) to produce strategic noise maps every five years. Round history:

| Round | Year | Methodology |
|---|---|---|
| 1 | 2007 | Original |
| 2 | 2012 | — |
| 3 | 2017 | — |
| **4** | **2022** | **CNOSSOS-EU model — current** |
| 5 | ~2027 (forthcoming) | TBC, may incorporate post-2022 measurement campaigns |

**Round 4 is the latest official round (verified 2026-07-23).** As of July 2026 no Round 5 data has been published; Round 4 (published 2022) remains the current official DEFRA strategic noise mapping. The consumer site states this alongside the aircraft-noise legend, so users and B2B reviewers see the data vintage without opening this document.

**Within-round stability.** Round 4 stays canonical until ~2027. Within a round, the underlying noise data is treated as static: ~95% of postcodes will have unchanged exposure profiles between rounds because flight paths and motorway alignments don't move year-to-year.

**Edge cases where 5-year data may understate change**:
- Areas under new infrastructure (HS2 partial open ~2027-2030)
- Heathrow third runway (consented but not built)
- Gatwick second runway (planned)
- Major flight-path re-plats (rare; consultation-driven)
- New bus / coach corridors

**Other sources, refresh cadence at a glance:**

| Source | Cadence |
|---|---|
| HM Land Registry HPI | Monthly |
| HM Land Registry Price Paid | Monthly |
| postcodes.io / Royal Mail PAF | Quarterly |
| ONS denominator data | Annual |
| Ofsted school ratings | Continuous (per inspection) |
| TfL Open Data | Real-time |
| **DEFRA noise mapping** | **5 years** ← slowest |
| MHCLG EPC | Continuous (per certificate issued) |

**Versioning + reproducibility.** The API response includes `methodologyVersion` (currently `"5.7"`). On any methodology change — including a new noise-mapping round — this version increments. (This line used to say Round 5 data would "jump to 4.0"; v4.0 was spent on the road-noise component on 2026-08-29, so a Round 5 roll takes the next number available at the time rather than a reserved one. Reserving a version for an event with no date is how a version number comes to disagree with what shipped.)

> **Corrected 2026-08-04.** Two errors in the sentence above. (1) It said "currently `3.1`", **stale by four versions** — the live API returns `3.5`. (2) It promised *"integrators can pin to a specific version via `?methodology=X.Y` (where supported)"*. **That parameter is not implemented anywhere.** `backend/lambdas/score/app.py` never reads it, so the request is silently ignored and the caller receives current-version numbers while believing they pinned. The hedge "(where supported)" was doing a great deal of work; it is nowhere supported.
>
> The claim is **withdrawn rather than built.** Real pinning means retaining prior data vintages *and* prior formula code paths — this document's own §6 shows why, since reproducing v3.0 needs the pre-v3.2 clamp, the pre-v3.3 weights and the pre-v3.4 growth formula. That is a substantial piece of engineering and there is no paying customer to justify it yet. **It will be built when a contract requires it, not before, and this document will not claim it until it exists.**
>
> **What does exist today** is `?compare=previous`, which returns the current score alongside the prior vintage with an exact weighted-sum attribution of what moved — see §4.7 and `/v1/changes`. That answers "what changed and why", which is most of what pinning is usually wanted for, though it is not the same guarantee.

**Round 5 transition plan (forecast: late 2027).** When DEFRA publishes Round 5:
1. New aircraft + road GeoTIFFs are downloaded from the data.gov.uk dataset pages
2. The offline loader (`scripts/load_defra_raster.py`) is re-run; it overwrites by postcode key, so 1.7M new values cleanly replace the old ones with no migration needed
3. `METHODOLOGY_VERSION` in the score Lambda bumps to `4.0` (from `3.8` as at 2026-08-11)
4. Methodology document updates with the new round reference and any methodology-model changes (e.g. CNOSSOS revision)
5. B2B customers get the standard 14-day advance notice via email
6. ~~Old responses remain reproducible by passing the prior `?methodology=` value~~ — **not available; that parameter is unimplemented, see the correction in §16.** Use `?compare=previous` and `/v1/changes` to see what moved between vintages

The Lambda's quiet-resolution chain (raster → Haversine → borough) means the API silently upgrades to the new data; no client changes needed at the integration layer.

**Practical inputs for the loader (verified URLs, 2026-05-06):**

- DEFRA Aircraft Noise (Round 4): https://www.data.gov.uk/dataset/airport-noise-all-metrics-england-round-4
- DEFRA Road Noise (Round 4): https://www.data.gov.uk/dataset/38b1444f-47a0-42ca-a358-0d145fcf7d5c/road-noise-all-metrics-england-round-4
- DEFRA umbrella + methodology: https://www.gov.uk/government/publications/strategic-noise-mapping-2022
- ONS NSPL catalogue: https://www.data.gov.uk/dataset/national-statistics-postcode-lookup-uk
- ONS Open Geography Portal: https://www.ons.gov.uk/methodology/geography/geographicalproducts/postcodeproducts

Both DEFRA dataset pages have an interactive "Download data by area of interest and format" tool. Select **all of England**, **GeoTIFF** format, and the **Lden** metric, submit, and download once the export is prepared (typically 5 minutes).

> **Corrected 2026-08-06: the interactive tool is not the only route, and for road noise it is no longer the one we use.** The dataset pages also publish an **OGC WCS endpoint**, which takes bounding-box requests over plain HTTP and returns the same GeoTIFF under the same licence. `scripts/fetch_defra_road_noise.py` uses it to pull Greater London directly, so the road-noise raster is reproducible from a terminal rather than dependent on someone clicking through a portal. That also removes the manual step from the Round 5 plan above.
>
> One constraint found by measurement: a single request for the whole Greater London bbox returns **504**. 20 km tiles return 200 in a few seconds each (2000x2000 at native 10 m), so the script tiles and mosaics — 12 tiles, ~62 MB output.
>
> **Coverage differs enormously between the two rasters, and it changes what each can support.** The aircraft raster carries data for **6.2%** of its grid, because DEFRA's aircraft contours are localised lobes around airports — which is why the raster tier is quarantined (§4.5). The road raster carries **92.2%**, because roads are everywhere. Road noise therefore does not inherit the coverage defect that blocks aircraft, and can be scored honestly for nearly every London postcode. Measured 2026-08-06: range 40.0-92.7 dB, median 51.7, Hyde Park Corner 70.1.

## 8. Attribution

Live API responses include a `sources` array in the response body. Consumers redistributing Underflight outputs are expected to preserve attribution.

> Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
> Powered by TfL Open Data.

## 9. Suitability and intended use

Underflight **is** suitable for:
- Property due-diligence layers within conveyancing search bundles
- Per-property risk and quality signals in mortgage underwriting workflows (Sharia-compliant home purchase plans particularly)
- Buy-side property platform overlays informing renters and buyers
- Insurance underwriting input for property-quality-aware pricing
- Site selection for build-to-rent operators
- Local authority and public-sector planning workflows

Underflight **is not** suitable for, and should not be used as:
- A regulated property valuation (RICS Red Book or equivalent)
- A substitute for a chartered surveyor's report, mortgage survey, or homebuyer's report
- A guarantee of any particular financial outcome
- An EPC certificate replacement
- A flood, contamination, environmental, or legal-risk signal, for these use a dedicated provider (Landmark, Climate X)

Customers integrating Underflight are expected to surface this suitability statement (or an equivalent) in user-facing UI where the score is displayed.

## 10. Bias and fairness considerations

### Inputs we do not use

The following are **never** used as inputs to the Underflight:
- Race, ethnicity, religion, age, disability status, sexual orientation, or any protected characteristic
- Current or historic ethnic or religious composition of the area
- Income or wealth distributions of residents
- Asylum-seeker accommodation density

### Indirect-correlation risks we do acknowledge

- **Crime rates** correlate with deprivation indices (ONS published correlations). A low crime score is a signal about *reported crime statistics*, not about the residents of a borough.
- **Schools data** uses Ofsted ratings, which have known correlations with intake demographics (Education Policy Institute analyses). We display the rating as-is; we do not adjust for intake.
- **Transport scores** correlate with infrastructure investment, which has historic geographic biases. Hackney scores `excellent` for transport despite no Underground because we count Overground, National Rail, and bus density.

### What the score is and is not

The Underflight is **descriptive** (what is observably true) and is not **prescriptive** (what should be true, what someone should value). The persona presets and `?weights=` override exist to keep the decision in the hands of the consumer.

### Geographic granularity

Borough-level data masks within-borough variation. Hounslow's borough-wide noise impact is "severe" because of Heathrow, but parts of Chiswick are materially quieter. Per-postcode resolution does not currently improve this; planned improvement is Haversine-based per-postcode flight-path distance scoring (consumer site already implements this; API integration tracked in v2.1 of the methodology).

### Reporting

If an Underflight output reflects bias or unfair input handling, contact via the GitHub repository's issue tracker. We log and review reported concerns.

## 11. Editorial choices and why they're not arbitrary

A B2B audit team will challenge any number that lacks justification. This section names every editorial choice in the methodology and gives the reasoning. Where there isn't a single published source to anchor a choice, we say so.

### 11.0 Scale direction: scores rise, measurements rise, and the label says which

**Two opposite conventions run in this product, deliberately. Do not harmonise them.**

| Kind of number | Direction | Label pattern | Where |
|---|---|---|---|
| **Score** (0–10 component) | higher = **better** | names the *good* thing — `Quiet Skies`, `Affordability`, `Liveability` | `index.html` score panel, `/v1/score` components |
| **Measurement** (physical unit or a 0–10 stand-in for one) | higher = **worse** | names the *bad* thing — `Road noise 49.5 dB Lden`, `NO₂ 23.9 µg/m³`, `Aircraft noise 2/10 noise` | `/v1/environment`, the browser extension's Environment section |

The rule is **not** "noise always goes up". It is that a number's direction must agree with everything it is displayed *beside*, and the label must name which thing is being counted.

A score component sits alongside Affordability and Growth, where higher is better; making noise rise there would leave one bar filling up to mean the opposite of its neighbours. A measurement sits alongside dB and µg/m³, where higher is worse; a quiet score there does the same damage in reverse. **That reverse case was a live defect**: until 2026-08-08 the extension rendered `Aircraft noise 8/10` from a quiet score, so the row with the *longest* bar was the *quietest* one, and the only thing distinguishing them was the word "quiet" in the smallest text on the row.

**Consequence, and it is intended:** the same postcode reads `Quiet Skies 8/10` on the site and `Aircraft noise 2/10` in the extension. That is one value under two labels, not a disagreement — `/v1/environment` returns `aircraftQuietEstimated: 8` and the extension displays `10 − 8`, a transform asserted against the live endpoint in `tests/extension-e2e.mjs`. It is written down here because it *looks* like the site/API divergences this project has genuinely had three times, and a future session correcting the resemblance would reintroduce the defect above.

| Editorial choice | Defensible reasoning |
|---|---|
| `IMPACT_TO_QUIET` value scale (10 / 7.5 / 5.0 / 3.0 / 1.5 / 0.0) | The dB Lden bands are DEFRA-anchored; the score values reflect the inverse-square-ish relationship between noise dB and health effect documented in WHO meta-analyses. The non-linear spacing (3 → 1.5 = halving) reflects that small dB increases at high baselines have outsized effects. |
| `SCHOOL_SCORE` values (10 / 9 / 6 / 3) — **RETIRED 2026-08-02** | **This row previously claimed the bands were "anchored to the Ofsted national distribution". That claim was false**, which is why v3.5 removed them: no threshold on "% Good or Outstanding" reproduces the stored bands, and the measure behind them was withdrawn by Ofsted in September 2024. Retained here as a record of a defence that did not hold up, because the point of this section is that a stated justification can be checked. Schools now uses `school_score(p8) = clamp(5.0 + 5.0 × p8, 0, 10)`, whose anchors are external constants (0.0 = national average, ±1.0 = one grade per subject) rather than editorial. The legacy bands survive only as a fallback for areas with no Progress 8 figure — in London, the City of London alone. |
| Heliport bands (+2 / +1 within 3 km / 5 km) and the 3 km / 5 km radii | **Editorial, declared.** The *relative* weighting between sites is derived — sound energy sums logarithmically, so annual movements contribute `10·log₁₀(N)`, the same basis as Lden under END 2002/49/EC (§4.1). That is what separates the 12,000-movement sites from the ~1,600-movement air-ambulance pads. The absolute band values and the two distance radii are **not** anchored to any published source; they mirror the airport-proximity structure above for internal consistency. **Both surfaces** — `/v1/score` has implemented this term since 2026-08-03 (`HELIPORTS_LONDON`, kept identical to `index.html` by `test_heliports_match_the_site`). This cell said "Consumer site only" until 2026-08-31. See §4.5. |
| Denham Aerodrome's weight | **Editorial, declared, and the weakest link in this table.** No published movement figure exists: Buckinghamshire Council, the Denham Aerodrome Consultative Committee and the aerodrome's own material were all checked (2026-08-03). Its weight is assigned by analogy to Elstree, a comparable general-aviation aerodrome with documented helicopter operations. Affects 1.50% of Greater London. Revise on publication of a type breakdown. |
| `CRIME_TO_SCORE` slope and intercept | Calibrated so that London median crime rate (88/1000) yields score 7.5, and rate=50 (cleanest London tier) yields 10. Slope of −1 per 15 units chosen so a 50% increase above median crosses the "below average" threshold. |
| `TRANSPORT_SCORE` 4-tier categorisation | Approximates TfL PTAL bands (PTAL 0-6b reduced to 4 tiers) for interpretability. Direct PTAL integration is on the v2.1 roadmap. |
| `HEALTH_SCORE` 3-tier and 10% liveability weight | Healthcare has lower variance across London (most boroughs within 5 km of full A&E per NHS England target), so finer resolution would over-discriminate. Lower weight reflects lower variance. |
| Liveability sub-weights 35/30/25/10 | Editorial, informed by Rightmove/Zoopla buyer-priority research showing schools and crime as top-2 factors, transport material in London, healthcare lower-variance. Customers wanting different sub-weights should use `?weights=` at the score-component level. |
| Default component weights **38/31/0/31** (`balanced`, `app.py` `PERSONA_WEIGHTS`; growth is 0.00 outside the `investor` persona since v3.3) | Editorial, quiet weighted prominently because it is Underflight's distinctive value (other tools underweight it). Customers wanting different defaults should use a persona preset or `?weights=`. |
| Persona preset weights | Each preset reflects typical-segment priority research (family ↔ schools-dominant; investor ↔ growth-and-affordability-dominant; etc.). Specific values are convention; customers should use `?weights=` for tailored profiles. |

### What we don't claim

- We do not claim the score predicts house-price returns. The growth component is descriptive, not predictive.
- We do not claim the score correlates with subjective happiness or reported wellbeing. We have not validated against survey data.
- We do not claim that two boroughs with the same score offer equivalent quality of life. Components matter; aggregate scores hide trade-offs.
- We do not claim the methodology is the only valid weighting. Customers with different priors should use `?weights=`.
- We do not claim Underflight is suitable as the *sole* decision input for any property purchase. It is one signal among many, and our suitability statement (§9) lists what it complements rather than replaces.

### Methodological alignment with established UK indices

Underflight's Liveability component covers similar ground to the **English Indices of Deprivation (IMD)**, see [Reference 9, §19](#19-references), the official UK government composite of seven deprivation domains (Income, Employment, Education, Health, Crime, Barriers to Housing, Living Environment). Underflight's Liveability uses Education (schools), Crime, and Health-adjacent inputs that are also components of IMD, computed with similar methodologies but at borough rather than LSOA resolution. Customers wanting a finer geographic granularity for socioeconomic context should consult IMD directly; Underflight is intended as a complementary buyer-facing signal rather than a deprivation index.

## 12. Accuracy and validation

### Validation completed

- **Postcode resolution** verified against the ONS National Statistics Postcode Lookup via `postcodes.io`.
- **Borough name normalisation** handles known aliases (`City of London Corporation` → `City of London`, `Barking and Dagenham` ↔ `Barking`).
- **DEFRA noise impact bands** spot-checked against Round 4 strategic noise mapping rasters at borough centroid points.
- **Sold price data** sample-validated against the public Land Registry portal.
- **EPC band aggregates** sample-validated against both the legacy `epc.opendatacommunities.org` portal and the new `get-energy-performance-data.communities.gov.uk` service post-migration.
- **Worked-example reproducibility** is built into this document, running the calculations by hand on a real postcode response yields matching values within rounding tolerance.

### Validation outstanding (gating items before any contractual accuracy claim)

- **Independent measured-noise validation**, comparing predicted DEFRA Lden bands to ground-truth dB measurements at known properties using a calibrated sound meter, across at least 30 sample sites. *Required before any underwriting integration.*
- **Panel-of-experts review**, submission of the methodology document to chartered surveyors, RICS valuers, and noise consultants for independent critique.
- **Outcome correlation study**, comparing Underflight outputs against medium-term property outcomes (capital growth, void rates, transaction times) to assess predictive validity.

These items are tracked in the public roadmap. Customer contracts will explicitly note the validation tier the methodology has reached at the time of contract execution.

## 13. Limitations

- **Live aircraft tracking removed (2026-05-07).** The consumer site previously displayed live OpenSky positions on its map and 3D radar prototype. Re-reading OpenSky's terms confirmed a written agreement is required for any operational use including consumer surfaces; the feature has been removed end-to-end (Lambda + UI) pending a licensing reply (OpenSky Ticket #835285). The B2B API was never affected — `/v1/score` aviation context comes from DEFRA, not from live aircraft. If a paying integrator needs live aviation data before OpenSky's reply lands, alternatives under consideration are AviationStack (free tier 1000 req/month, commercial-friendly licensing), FlightAware AeroAPI, and self-hosted ADS-B receiver feeds.
- **Per-postcode noise resolution shipped (v3.0 + v3.1).** Per-postcode quiet via Haversine to airports + flight-path geometry shipped 2026-05-05 (v3.0). DEFRA raster sampling at postcode centroid shipped scaffolded 2026-05-05 (v3.1) and ran against the full ~2.5M NSPL postcode list 2026-05-07. Borough-level fallback retained for postcodes outside the raster bbox (Scotland, NI, edge cases).
- **Price trend signal** is a simple linear trend; it does not capture cyclical effects or local development announcements.
- **NYC support shipped (2026-05-05/06).** ~182 residential ZIPs supported via static lookup, ~110 with per-ZIP centroids for the v3.0 Haversine quiet path. Non-NYC US ZIPs return a structured 404.
- **EPC service migration** is complete (2026-05-05) but the new service exposes a narrower per-search response than the legacy service; numeric ratings are synthesised from band midpoints.
- **Underflight is not regulated** under the Estate Agents Act 1979 or the Property Misdescriptions Act 1991. Customers integrating into regulated workflows are responsible for their own FCA, PRA, and ICO compliance.

## 14. Comparison to alternative tools

| Tool | Owner | Primary buyer | What they do | Overlap with Underflight |
|---|---|---|---|---|
| **Hometrack** | Zoopla / DMGT | Mortgage lenders | UK-wide automated valuation models | None on noise/livability; valuation-focused |
| **Climate X** | Independent (institutional Series A funding) | Lenders, insurers | Climate physical risk (flood, heat, subsidence) | Complementary domain; not competing |
| **Landmark Riskview** | Landmark Information Group / DMGT | Conveyancers (via aggregator searches) | Environmental risk, contamination, **DEFRA road noise** | Shares the noise data source; does not compose into a holistic per-property score; no halal-finance angle |
| **Sprift** | Independent | Surveyors, conveyancers | Multi-source property intelligence | Broader scope, lower depth on each input |
| **TwentyCi** | Independent | Property marketing teams | Listing-stream and market intelligence | Different audience |

Underflight's positioning combines noise + livability composite scoring with halal-finance-aware framing and an "ethical alternative to incentive-misaligned listings platforms" stance. Aggregator partnerships are seen as complementary, not competing.

## 15. Personal data and GDPR

- The consumer site does not store personally identifiable data beyond a session cookie. Saved favourites are scoped to a free-text userId; no email, name, or device identifier collected.
- The B2B API (`/v1/score` and `/v1/score/batch`) does not return per-property data, borough-level scoring keyed by postcode. No personal data exposed.
- Per-property EPC data may include household-identifiable address fields. The consumer site shows aggregated postcode-level summaries by default; per-address detail rendered only when explicitly searched.
- The energy ratings per council (§4.9) are counted from the EPC register's full file, which lists homes by address. The file is downloaded, counted (no address field is used) and deleted; only figures for whole council areas (the counts per band and tenure, the median score, the certificates left out) are kept and published (privacy policy s5, `#epc-counts`).
- Future per-UPRN endpoint, if introduced, will require authenticated customers with documented lawful basis (typically UK GDPR Article 6(1)(f) legitimate-interest for due diligence).
- All data processed in **AWS eu-west-2 (London)** for UK data residency. **AWS is the sole sub-processor of customer data for the scoring path**, and Bedrock in `us-east-1` is an AWS service reached only by the key-gated `POST /v1/chat`. It is **not** the only sub-processor overall: `SUBPROCESSORS.md` lists eighteen rows, including Overpass in Germany for `/nhs`. Corrected 2026-09-07; `SECURITY.md` had this same sentence corrected on 2026-08-03 and this copy was missed. Cloudflare provides DNS and domain registration services (no access to API requests, responses, or customer data); GoatCounter handles consumer-site analytics on the marketing surface only (no API traffic) and stores no PII.
- A Data Processing Agreement (DPA) is signed with B2B customers handling personal data through the API.

## 16. API contract and stability

### v1 stability commitment

The `/v1/*` API path is committed-stable for **a minimum of 12 months** from the first paying-customer integration. During that period:
- No path or response-shape change will break existing clients.
- New fields may be added without prior notice (clients ignore unknown fields).
- New endpoints under `/v1/` may be added.
- New optional query parameters may be added.

### Breaking changes

Any breaking change deploys under `/v2/`; `/v1/` remains for **at least 6 months** after `/v2/` GA. Customers receive **at least 90 days' deprecation notice** before `/v1/` is decommissioned.

### Methodology changes

Material changes (any borough's score moving by >0.5 under default weights):
1. Announced in the changelog and to API customers via email.
2. Subject to **14 days' advance notice** before the change takes effect. **Corrected 2026-08-04:** this previously promised a "14-day grace period during which the prior methodology version remains accessible via `?methodology=`". No such parameter exists, so no grace period was ever technically available — the notice period is real, the version-pinning mechanism behind it was not. Stated as notice-only until pinning is actually built.
3. Documented as a `methodologyVersion` bump in the API response.

Non-material changes ship without notice.

### Status and incidents

A status page at `status.skyscore.com` is planned for general-availability launch.

### Rate limits and quotas

The free-tier `SkyScoreFreeTierKey`, as enforced by `ScoreFreeUsagePlan` in
`backend/template.yaml`:
- 10,000 requests per month
- 5 requests per second burst
- 2 requests per second sustained
- **10,000 scores per month, because for a free key a request and a score are
  the same unit.** `/v1/score/batch` is denied to this plan per-method
  (`RateLimit: 0`, which the gateway answers with 429), so a single request
  cannot carry more than one query.

Until 2026-09-01 this block advertised a monthly quota one hundredth of the
enforced one, half the sustained rate, and explained the score ceiling as a
request quota multiplied by a hundred-query batch - the figures and the
mechanism from before 2026-08-21, when batch was denied to free keys. Every
figure here but the burst was wrong, in the document an integrator's auditor
reads.

The superseded numerals are deliberately not restated. A drift gate cannot
distinguish a quoted historical figure from a live claim, and neither can a
reader skimming for the limit. Every figure above is now asserted against
`ScoreFreeUsagePlan` by `FreeTierQuotaDriftTests`, which reads this section.

Paid tiers introduced when first paying integrator commits.

## 17. Versioning

Methodology and API contract versioned independently:
- **Methodology versions** track scoring logic / weights / data source changes. Major bumps signal breaking changes.
- **API versions** pinned in URL path (`/v1/score`, `/v2/score`).
- Score values from prior methodology versions remain reproducible from archived inputs; the API response includes `methodologyVersion`.

## 18. Provenance and integrity

**Provenance is stated per city, and only for what actually answered.** Every `/v1/score` response carries a `sources` array and a `sourceBreakdown` object naming the origin of each scored component. Both are resolved from the city being scored — they are not a fixed list.

This matters because the bodies behind the data are jurisdictional. DEFRA, MHCLG, HM Land Registry, ONS, the Home Office, DfE, TfL and NHS England hold remits in the United Kingdom, and the Open Government Licence v3.0 covers UK Crown copyright. None of that applies to a New York score, so a New York response credits its own sources — NYPD CompStat-derived crime rates, curated borough price and noise data — and states explicitly that OGL does not apply to it.

Where a component has no source, the response is required to say so rather than publish a silent default. A future city added without its liveability inputs must declare `sourceBreakdown.live` as unsourced, and a `quiet` band derived from flight-path geometry rather than a DEFRA raster sample must be declared a provisional estimate — the dB Lden thresholds in §3 are only evidenced where the raster has actually been run.

A city that is scoreable but has no provenance entry is a test failure (`test_every_city_has_its_own_provenance`), so a new city cannot inherit another's sources by omission.

**Not every source is openly licensed.** The UK flight routes and runway axes the quiet estimate reads come from the UK Aeronautical Information Publication, published by NATS, which is public but not under the Open Government Licence. Since 2026-10-07 every response for a city whose geometry reads an AIP airport ends its `sources` array with a line naming it ("Flight routes: UK Aeronautical Information Publication (NATS) ... public but not openly licensed, and not for navigation"), and `sourceBreakdown.quiet` names the airports. The line is derived from the geometry the engine scores with, not listed by city: South Yorkshire (no airport) and New York (hand-drawn corridors) carry none. It is appended last, so no existing index moves. Guarded by `FlightRouteProvenanceTests`, whose expectation is read from `data/flight-procedures.json` rather than from the engine.

- **Source code**: <https://github.com/billkhiz-bit/london-flight-path-map>
- **Live API**: `https://2gjfdzg20c.execute-api.eu-west-2.amazonaws.com/prod/`
- **API browser demo**: <https://underflight.app/score-demo/index.html>
- **Methodology document** is committed to the repository and versioned with the codebase.
- **Issues / methodology questions**: GitHub issues, or via the consumer site contact form.

## 19. References

1. **DEFRA Strategic Noise Mapping**, Round 4 (published 2022, data as at 2021). Methodology and Lden band classification: <https://www.gov.uk/government/collections/strategic-noise-mapping>
2. **World Health Organization**, *Environmental Noise Guidelines for the European Region* (2018). Health-effect thresholds for transportation noise (aviation, road, rail): <https://www.who.int/europe/publications/i/item/9789289053563>
3. **Ofsted**, state-funded school inspection grades, management information published quarterly. Live distribution data: <https://www.gov.uk/government/collections/ofsted-publications>
4. **Office for National Statistics**, *Crime in England and Wales*, quarterly bulletin with police-recorded crime by police-force area (numerator) and ONS mid-year population estimates (denominator): <https://www.ons.gov.uk/peoplepopulationandcommunity/crimeandjustice/bulletins/crimeinenglandandwales/latest>
5. **Transport for London**, *Public Transport Accessibility Levels (PTAL)*. Methodology and 9-band classification (0, 1a, 1b, 2-6a, 6b): <https://tfl.gov.uk/info-for/urban-planning-and-construction/planning-with-webcat/webcat>
6. **EU Environmental Noise Directive 2002/49/EC**, the regulatory framework that DEFRA implements via the Strategic Noise Mapping rounds. Defines Lden as the day-evening-night equivalent sound level, with weightings used by Underflight's quiet component: <https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32002L0049>
7. **HM Land Registry, UK House Price Index (HPI)**, the official monthly UK property price index, used as the source for the Affordability and Growth components: <https://www.gov.uk/government/collections/uk-house-price-index-reports>
   7a. **ONS, CPIH annual rate, all items (L55O, MM23)**, the deflator for the Growth component since v5.1: <https://www.ons.gov.uk/economy/inflationandpriceindices/timeseries/l55o/mm23>
8. **Care Quality Commission (CQC)**, official healthcare regulator for England. Ratings use the same 4-tier structure as Ofsted (Outstanding / Good / Requires improvement / Inadequate). On the methodology roadmap as the anchor for the Healthcare component in v3.0: <https://www.cqc.org.uk/about-us/transparency-data-information/data-and-statistics>
9. **English Indices of Deprivation 2019** (and successor 2024), the official UK government composite covering seven domains: Income, Employment, Education, Health, Crime, Barriers to Housing, Living Environment. Underflight's Liveability component is methodologically aligned with IMD's Education, Crime, Health, and Living Environment domains: <https://www.gov.uk/government/statistics/english-indices-of-deprivation-2019>
10. **UK GDPR / Data Protection Act 2018**, ICO guidance on legitimate-interest assessment for property due diligence: <https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/lawful-basis/legitimate-interests/>

## 20. Changelog

- **2026-12-18 (no version change)**, **`?compare=previous` for every UK city, and the previous score anchored on the previous quarter's whole pool.** (1) *Defect:* only London held a previous-vintage table, so the other twelve UK cities declined to compare, and London's own previous scores were anchored on a pool of London's September beside every other city's OCTOBER prices: the engine's own docstring (audit M8, 2026-09-14) had called that pool "an approximation" and "the honest fix is a previous-vintage price for every city". By the October roll it was no longer harmless: London's previous growth yardstick was Hartlepool's October +5.1% standing in (`strongestGrowthStandIn: true`) where September's was Sunderland's +4.7%, and the previous price band's p5 was October's (161,589) beside September's p95. (2) *Change:* `PREVIOUS_PRICE_TREND` holds September 2026's price and trend for all 97 sterling boroughs, written from HM Land Registry's own file by `build_hpi_prices.py --write-previous` (London's 33 rows identical to the old table); every sterling city declares `hasHistory`; a set built by `previous_dataset()` is a `PreviousVintage`, and a pool built around one takes every other city at its own previous figures (`pool_slices`, the one rule the band, the growth extremes and the yardsticks read). `check_quarter` now fails on any city's table left behind, missing or short. (3) *Effect:* no current score moves. Every UK city's `?compare=previous` answers with a `comparison` block; the previous pool is September's: band 159,630-700,172 (HPI's own September figures; the band published in September read 159,341 at the low end, from live tables that held Darlington within the £500 tolerance) and growth extremes +4.7% / -21.3%. On `/v1/changes`, London's previous yardstick is Sunderland's September +4.7%, measured, so the summary says it "changed from Sunderland (Tyne and Wear) (+4.7%) to Hartlepool (Teesside) (+5.1%)"; 3 of London's 76 previous scores (balanced and investor) move by 0.1 (balanced Havering 6.7 -> 6.6 and Sutton 7.1 -> 7.0, investor Newham 4.5 -> 4.4), and `balanced` now reads 2 rose and 1 fell where it read 2 and 3. (4) *Guard:* `PreviousVintageEveryCityTests` (every sterling city holds exactly its boroughs; a sterling city with history and no table raises rather than report a zero; the previous pool equals every city's September; every borough's comparison reads its own September price), proven red on four mutants restoring the old behaviour; `test_a_boroughs_first_record_is_its_own_citys` holds the table below the last `*_BOROUGHS` dict, where a whole-file search cannot hit it first (red for 33 of 33 London boroughs on the old placement). (5) *Wording, found by review before release:* the explanation that comes with a comparison (`why`, `explanation`) had only ever been reached by London, and said "Ranked against every London borough" (the rank is within the borough's OWN city, now named), "What moved was the rest of London" for an unchanged price (the affordability band is national since v5.0, as the next step of the same explanation says: now "the national band it is measured against"), and "Still rising, just far more slowly" for every pair of rises, faster ones included (now said by which way the pace moved). `test_every_citys_explanation_names_its_own_city` reads every UK borough's explanation, red on each of the three old sentences.
- **2026-12-16 (no version change)**, **monthly vintage roll to October 2026 HPI, all thirteen UK cities, the first roll since June to move the quarter key (2026-Q3 -> 2026-Q4).** `avgPrice`/`trend` moved to HPI 2026-10 in BOTH holders (87 of 97 prices, 91 of 97 trends; 178 fields past the check's tolerance), the deflator to ONS CPIH for October (3.7%, from September's 3.6%); every area page, `/how-it-works/` and the open-data CSV were rebuilt and §6 re-derived from the engine. `SNAPSHOT_VINTAGE` is now `2026-Q4` and `PREVIOUS_VINTAGE` `2026-Q3`, so London's `?compare=previous` and `/v1/changes` explain September-to-October movement: the previous table is September's HPI, written from HPI by `build_hpi_prices.py --write-previous`, never copied, and `check_quarter` (inside `--check`) fails on a key, previous key, previous table or deflator left behind. Effects: `balanced` moves 12 of 97 scores by 0.1 (7 up, among them Hounslow 3.4 -> 3.5; 5 down, among them Merton 6.0 -> 5.9; 50 affordability and 85 growth components moved); `investor` moves 63 of 97, the largest Kirklees 7.9 -> 6.9 and Sunderland 8.7 -> 7.8. The national band moved 159,341-700,172 -> 161,589-691,182. The pool's growth anchors: the steepest real fall is still Westminster's (-21.3% -> -20.6%), the fastest rise is now Hartlepool's +5.1% (Sunderland's +4.7% in September). §6's Wandsworth: affordability 0.079 -> 0.073, growth 3.005 -> 3.034, the total 5.1 unchanged; its persona table, stale since the 1 December air roll, re-derived. *Effect on scores:* the roll's only.
- **2026-12-01 (data, no version change)**, **Air quality rolled to DEFRA's 2025 maps, which come from a new model, CMAQ-Urban, not PCM.** (1) *What changed at DEFRA:* for the 2025 compliance assessment DEFRA replaced its PCM model with CMAQ-Urban ("a new, more advanced national model", its full technical report still to come) and published the 1 km maps on GOV.UK as GIS downloads, not on uk-air as CSVs; uk-air's 2025 file stayed 404, which our freshness check read as "not published" from 9 October to 1 December. `scripts/convert_defra_air_gis.py` now converts the GOV.UK files into the same CSVs, on each pollutant's own 2024 grid (NO2 254,905 cells, PM2.5 254,904; the 2025 files' 157,578 cells off our grid are left out), and `scripts/check_air_quality_vintage.py` asks GOV.UK. (2) *Checked before rolling:* against DEFRA's own AURN background monitors (at least 75% capture), each model in its own year, CMAQ-Urban 2025 fits at least as well as PCM 2024 did: NO2 mean absolute error 1.63 vs 2.12 µg/m³ (74 and 75 sites), correlation 0.92 vs 0.89; PM2.5 0.77 vs 0.81, correlation 0.70 vs 0.54. In London PCM 2024 read background NO2 +2.07 µg/m³ high on average (8 sites; Bloomsbury 30.7 against 22.5 measured), CMAQ-Urban 2025 -0.31. Across all background sites the map's change matches the measured one (NO2 +6% mapped, +5% measured; PM2.5 +12%, +14%). (3) *Effects:* city NO2 falls (London's borough mean 18.8 -> 15.7) and many rural and suburban squares rise, PM2.5 rises almost everywhere; 22 air bands move (3 poor -> moderate, 17 good -> moderate, 2 moderate -> good); `env` moves on 75 of 97 UK boroughs and the `balanced` score on 21, each by 0.1 (9 up, among them Southwark 5.5 -> 5.6; 12 down, among them North Somerset 5.0 -> 4.9); §6's Wandsworth: ratio 1.89 -> 1.76, `env` 6.2 -> 6.4, total 5.0 -> 5.1. The monitors beside the model moved to 2025 too (`fetch_aurn.py`, pinned to the same year). The source line names the model, "DEFRA background pollution maps (CMAQ-Urban), annual mean 2025"; the API's source id stays `defra-pcm` so that no caller's code breaks. *Effect on scores:* as above; the method did not change.
- **2026-11-18 (no version change)**, **monthly vintage roll to September 2026 HPI, all thirteen UK cities, the third roll inside a quarter.** `avgPrice`/`trend` moved to HPI 2026-09 in BOTH holders (84 of 97 prices, 97 of 97 trends), the deflator to ONS CPIH for September (3.6%, from August's 3.3%); every area page, `/how-it-works/` and the open-data CSV were rebuilt and §6 re-derived from the engine. The quarter key stays `2026-Q3` and the previous snapshot May. Effects: `balanced` moves 36 of 97 scores by 0.1; `investor` moves 71 of 97, the largest Calderdale 8.3 -> 7.0. The national p95 fell 732,271 -> 700,172: it interpolates between the fifth and sixth dearest of 97, the City of London (726,633 -> 663,585) left the top six and Hammersmith and Fulham fell 754,825 -> 732,590, so Wandsworth, now the sixth, reads 0.1 for affordability. The pool's growth anchors moved: steepest real fall Westminster's -21.3% (the City of London's -17.3% in August), fastest rise Sunderland's +4.7% (Calderdale's +4.4%). §6 also corrects two lines no gate reads: the persona spread (it said 1.2 points; it was 2.3 at August and is 2.1 now) and the verification block's `methodologyVersion` (it said 5.1; the API says 5.7). *Tests:* `CompositeRenormalisationTests` rebuilt each score from the ROUNDED published components, a proxy the engine does not use (it weights quiet, afford and growth unrounded); this roll put City of London `quietlife`'s rounded components on exactly 5.05 while the engine's total is 5.0429, published 5.0 by the API and the site alike (all 1,128 borough-persona pairs compared). The weighting moved into `weighted_total()` unchanged (1,368 full results compared before and after, 0 differ) and the test reads the engine's own total from it; a constructed tie keeps it able to go red, and a mutated rescale turns it red. *Effect on scores:* the roll's only.
- **2026-11-01 (no version change)**, **the COVID-year comparison rolled to the CAA's 2025 Heathrow contours.** ERCD Report 2601 (August 2026, Table 12) replaces ERCD 2501's 2024 figures in `scripts/measure_covid_understatement.py`: the 55 dB Lden area 148.4 → **142.4 km²** (the CAA attributes the 4% fall to quieter types and more easterly operation, 37% against 27%), so DEFRA's 2021 map (75.6 km², re-measured, unchanged) is **1.9x** smaller, still about half. The other levels: 60 dB 59.0, 65 dB 21.4, 70 dB 7.0, 75 dB 2.7 km². The JSON's CAA keys lost their year (`caa_km2`, `caa_year`), so the next edition is a change to the script alone; `--check` now also fails a JSON written for another edition, and `--verify-caa` a PDF whose Table 12 is titled for another year (both proven red). *Effect on scores:* none; the ratio is a caveat, never a correction (rule below).
- **2026-10-23 (no version change; live 2026-10-29)**, **crime rates rolled to ONS year ending June 2026, the first quarterly crime roll.** ONS Table C4 (released 22 October 2026, still on mid-2024 population) moved 91 of the 93 borough rates it publishes for our thirteen UK cities, most by 0-3 offences per 1,000 (Westminster 355.5 -> 342.1, its crime sub-score already 0). Written into BOTH holders by code for the first time: `refresh_crime_from_ons.py --write-lambda --all` (the Lambda's copy, through build_borough_bands' city-scoped writer), then `--write --all` (the site's); `--check --all` and tests/test_borough_data_parity.py agree. Effects: liveability moves on 31 of 97 UK boroughs and the `balanced` score on 8, each by 0.1 (Rotherham 7.9 -> 7.8, City of Bristol 6.8 -> 6.9, Ealing 3.9 -> 3.8); section 6's Wandsworth moves 76.4 -> 76.6 and 8.24 -> 8.23, liveability still 7.8, total still 5.1. The edition every credit line names is now one constant, `CRIME_EDITION_LABEL`, derived like the site's `crimeVintage` from the script's EDITION: the site's label had been typed text and would have said March over June's rates.
- **2026-10-23 (no version change; live 2026-10-29)**, **every value says where it came from (`provenance`, `sourceIndex`).** (1) *Gap:* provenance was prose for people (`sources`, `sourceBreakdown`), with each dataset's period inside a sentence, so an integrator or an AI agent could not pass a figure's source, method and year through without parsing English. (2) *Fix:* each response gains `provenance`, one entry per value (its `sources`, its `method`: measured, modelled, statistic, register, curated, estimated, derived or reference; and, for a source's own figure, `resolution` and `period`), and `sourceIndex`, the sources used. It is built from what answered (the city's credit lines, the quiet tier, the line beside a figure), from the full response and then cut to the fields sent; a batch carries `sourceIndex` once. Periods are held equal to the loaders' own settings by a test. (3) *Effect:* additive; no existing field, value or score changes, so no version bump.
- **2026-10-23 (no version change; live 2026-10-29)**, **DEFRA's and the Environment Agency's figures are described as modelled, not measured.** (1) *Defect:* the API page, the OpenAPI descriptions of `liveResolution` / `environmentResolution` and of the raster tier, this file's own sections 4.5 and 7.4-7.4.1 and its worked example (step 3), the README, and the MCP server's `environment_at` tool called DEFRA's strategic noise maps and PCM air values, and the Environment Agency's flood map, "measured"; all three are model outputs (the consumer page `/how-it-works/` already said so), and the codebase keeps "measured air quality" for the AURN and Breathe London sensors. The MCP tool also promised a flood value `/v1/environment` never returns. (2) *Fix:* the descriptions say modelled; `measured` as a VALUE of the resolution fields is kept and defined as present for this place, and `measuredAtLocation` as read at this location, because renaming a field breaks integrators. (3) *Effect:* no field, value or score changes, so no version bump.
- **2026-10-22 (no version change)**, **monthly vintage roll to August 2026 HPI, all thirteen UK cities, the second roll inside a quarter.** `avgPrice`/`trend` moved to HPI 2026-08 in BOTH holders (80 of 97 prices, 95 of 97 trends), the deflator to ONS CPIH for August (3.3%, from July's 3.1%), and every area page and the worked example on `/how-it-works/` were rebuilt. The quarter key stays `2026-Q3` and the previous snapshot stays May, as at the July roll. Effects: **`balanced` barely moves** - 21 of 97 scores by 0.1 (52 affordability components moved; balanced weights growth at 0.00); **`investor` moves on 75 of 97**, the largest Calderdale 6.9 -> 8.3 and Wolverhampton 7.6 -> 6.5, ordinary monthly HPI noise in small cohorts (ROADMAP item 9). Both of the sterling pool's growth anchors moved: its steepest real-terms fall is now the City of London's -17.3% (Westminster's -23.1% in July; Westminster eased to -17.0%), and its fastest riser Calderdale's +4.4% (Trafford's +6.3% in July), so Calderdale scores the pool's 10.0 and every falling area is scaled against a shallower fall. Nothing about the method moved.
- **2026-10-22 (v5.7, no version change)**, **the San Francisco Bay Area is scored by the API** (section 4.8;
  built, deploying through Bill's reviewed changeset; the site keeps showing facts). (1) *Change:* the 50 cities
  join `/v1/score` by name on US scales anchored on California, with growth held out, its own price pool, and
  every withheld input named with its reason. Found by the audit the same day and decided by Bill before any
  Bay Area score was published: transport takes the UK's 75/50/25% cut-points (the first build had typed
  50/25/10% and called them the UK's), the crime anchor counts only agencies that police residents (21.39, not
  the all-agency 22.27), and growth is not scored. (2) *Effect:* no UK or New York score moves: every UK
  response is byte-identical before and after (1,634 compared), and New York's changes only in two lineage
  sentences, which had said it was "the only city outside the United Kingdom". A UK postcode in no covered city
  now answers "Not covered yet" rather than naming London.
- **2026-10-17 (v5.7)**, **New York's runway use is counted over the monitors' months, and a US runway lobe has a length.** (1) *Defect:* v5.6 counted New York's runway use over July and August while its monitors span January to July, and JFK's north-west monitors read 2 to 3 points quieter than measured. (2) *Change:* runway use counted every third day from 1 January to 30 July 2026 (71 days, adsb.lol); counted that way, winter flow adds JFK's runway 31L departures, whose endless lobe pointed at Lower Manhattan 19 km out and read it 3 to 4 points louder where US DOT's 2022 map paints nothing, so every US lobe now runs 15 km and no further (Bill's ruling). (3) *Effect:* Howard Beach, 150th and 165th Avenues read 0.0, 0.0 and +1.0 against their monitors (held out); JFK's nested leave-one-out error 1.28 -> 1.04, still louder than measured on average at all four airports; JFK's fitted size 1.8 -> 2.05. Queens' population-weighted estimate is 1.44, under the 1.5 cut, so its band moves high -> severe and its borough score 5.0 -> 4.4; the other four boroughs keep their bands. The Bay Area's fit is unchanged. No UK value moves.
- **2026-10-16 (v5.6)**, **New York's aircraft estimate is fitted to its airports' noise monitors.** (1) *Defect:* New York read eight hand-drawn corridors and Heathrow-sized airports, and was quieter than the Port Authority's monitors measured at 15 of 17 JFK monitors (2.4 points on average); its borough bands were hand-written and disagreed with the estimate in four boroughs of five, in both directions. (2) *Change:* the FAA's coded routes of the runway directions flown 10% or more of the time (counted from adsb.lol tracks, July-August 2026), runway lobes, fitted sizes and route weight, all four airports major (§4); the borough bands derived from it, population-weighted by ZIP area; the full map draws the routes it scores. Bill's ruling, 2026-10-16, with ANEEM as the yardstick. (3) *Measured:* nested leave-one-out MAE JFK 1.28, LaGuardia 1.25, Teterboro 1.70, Newark 3.40 (two monitors); louder than the monitors on average at all four. (4) *Effect:* Queens severe → high (quiet 0.0 → 1.5), Brooklyn high → moderate-high (1.5 → 3.0), the Bronx low-moderate → moderate (7.5 → 5.0), Staten Island low → low-moderate (10.0 → 7.5), each band rounded to the louder side of the population-weighted estimate; ZIP- and neighbourhood-level quiet moves across the city. `sources` now credits the FAA ("as is", without warranty) and the adsb.lol runway counts (ODbL). No UK value moves. (5) *Known limitation:* a summer runway count; JFK's north-west side reads up to 3 points quieter than its monitors. (6) *Guards:* `measure_us_quiet_yardstick.py --check`, `build_nyc_impact.py --check` and `tests/us-quiet-site-parity.mjs`, all blocking.
- **2026-10-07 (provenance, no version change)**, **The UK AIP is credited in `sources`.** (1) *Defect:* since v5.3-v5.5 the UK corridors and runway axes have been generated from the UK Aeronautical Information Publication (NATS), which is public but not openly licensed, and no response credited it, while `terms.html` obliges integrators to pass `sources` through to their own users (website audit 2026-10-06, C1). (2) *Change:* every city whose quiet geometry reads an AIP airport (the twelve UK cities with an airport) appends "Flight routes: UK Aeronautical Information Publication (NATS) ..." to `sources`, and `sourceBreakdown.quiet` names the airports; derived from the engine's own geometry, so South Yorkshire and New York carry none (§18). (3) *Effect on scores:* none; no weight, threshold or formula changed.
- **2026-10-01 (data, no version change)**, **Air quality rolled from DEFRA's 2022 background maps to 2024.** (1) *Why:* the loader was built in August against 2022 while 2023 and 2024 were already published, and nothing compared the served year with DEFRA's; `scripts/check_data_freshness.py` (advisory preflight) now asks every publisher, and the served year is ONE constant (`PCM_YEAR`) mirrored in the builder, the score Lambda's source line and §7's source table, with a blocking test that fails if any names another year - or reads another year's files. 2025 is due around mid-October and will roll the same way. (2) *What moved:* background NO₂ and PM2.5 fell almost everywhere (Leicester 16.4 → 14.4 µg/m³ NO₂; Earls Court SW5 27.7 → 24.0). 377 borough fields re-derived; four Leicestershire districts moved from `moderate` to `good` air. The `environment` component moved on 88 of 93 boroughs, mean **+0.31** (range −0.4 to +0.8); **46 of 102 `balanced` scores moved, by at most 0.2** (370 of 816 across all personas, mean +0.09). The worked example (§6) moves 5.0 → 5.1, `env` 5.6 → 6.2, from air alone. The per-postcode NO₂/PM2.5 that `/v1/environment` reports were reloaded from the same 2024 grids. (3) *Unchanged:* the method, every threshold and weight, and the WHO 2021 anchors. Background maps still understate the kerb of main roads, as §4.7 says. (Same day, no score effect: the flight-path procedures moved to AIRAC 2026-10-01 - re-fetched and compared, nothing changed but Newcastle's SID table being reissued under a new number with identical waypoints.)
- **2026-10-01 (v5.5)**, **The airport term is runway-shaped, not a circle.** (1) *Defect:* the geometry tier laddered the straight-line distance to each airport whatever the direction, so it read postcodes beside a runway as if they sat under its approach. Measured 3–15 km out on DEFRA's strip: error 1.30 within 15° of the runway axis, **3.66 at 30–60°, all of it too loud**. The audit-C1 disc defect (fixed for borough bands on 2026-09-01) one tier down. Found by breaking the estimator's error down by direction while testing a suggestion from Geovation's data clinic (2026-09-30) that flight altitude would help; altitude improved it by under 1% and is not used. (2) *Change:* the airport distance is `sqrt(along² + (4 × side)²)` across each airport's runway axis (§4.5; axes from UK AIP AD 2.12, generated into both holders by `build_flight_paths.py`, under its blocking `--check`), and `CORRIDOR_WEIGHT` is refitted **0.3 → 0.5** with it. Gatwick, Stansted and Luton gain runway records for their axes alone; they still feed no corridor. (3) *Measured before deciding, and the decision changed twice in a day:* `scripts/fit_airport_shape.py` scores every candidate against DEFRA's strip AND against blank cells inside each DEFRA raster's box, read as below that raster's measured floor (164,699 exact and 14,895 bound readings beside the strip). The 2026-09-30 scratch figures for k = 4 turned out to hold the weight at 0.45; refitted, k = 6 at 0.5 looked best overall. **Per city, it read quieter than DEFRA in five of eight cities** (West Midlands +0.66), hidden in the pooled figure because London is 72% of the strip. The rule is now per city: no city may come to read quieter than DEFRA, then the lowest combined error. (4) *Effect, held-out test half:* strip error **1.431 → 1.141**, beside the strip **1.226 → 0.770**, every city better, every city's bias negative (Greater Manchester **+0.20 → −0.16**, the one city the circle read quieter than DEFRA), strip readings over a point quieter than DEFRA **23.3% → 15.8%**. London's full-set figure, published on the API page, **1.320 → 1.032**, bias **−0.146 → −0.292**. On a 1% sample of DEFRA-unmeasured live postcodes, 31% move, mean **+0.31** quiet (about +0.10 `balanced`): 15.7% quieter beside runways (up to +5.8), 15.2% louder under corridors (at most −0.8). (5) *Unaffected:* DEFRA-measured postcodes (scored from the raster), borough bands (117 of 117), borough scores, the area pages and the open-data file, other than the version they print. (6) *Guard:* `fit_airport_shape.py --check` (advisory: its inputs are gitignored) fails if the shipped pair stops being the rule's pick, replacing `fit_corridor_weight.py --check`, whose unconstrained fit now returns 0.35 against a correct 0.5. **Provisional**, like the corridor weight: DEFRA Round 4 maps 2021.
- **2026-09-27 (coverage, no version change)**, **Greater Norwich joins the API as a preview: Norwich, Broadland and South Norfolk.** Raised by a member of the public near Norwich on 2026-09-26, whose postcode had been measured against London's airports (fixed that day: uncovered postcodes now say so). (1) *Composition:* the three authorities of the Greater Norwich Local Plan, not all of Norfolk. Leicester was widened to its county because affordability was then min-max within a city; since v5.0 it is national, so a three-authority cohort no longer manufactures spread. (2) *Measured before building:* every input but one is published per authority. HM Land Registry HPI (July 2026) and ONS Table C4 each carry a row per authority, and crime agrees for 3 of 3. **Progress 8 is published for Norfolk, not its districts**, so none of the three carries it, as for Nottingham's districts; each measures 3 of 4 liveability inputs. Road noise, air quality and flood were derived from the DEFRA and EA national coverages by the same scripts as every other English city, over live postcodes only. (3) *Aircraft noise:* **Norwich International is not mapped by DEFRA Round 4** (GetCapabilities lists 16 airports; it is not one), so quiet is geometry-only with the ladder floored at the smallest mapped airport, as at Teesside and Cardiff: pessimistic. Its two finals come from the UK AIP. Runway 27 uses its ILS glide path (3.0°). Runway 09 has neither an ILS nor an RNP approach, so the builder gained a third published source, the NDB chart's *recommended profile* gradient (5.3%, which is 3.03°); a runway with none of the three is still an error, never a default. Norwich publishes no SIDs, so no departures are drawn. (4) *Why no version change, and what moved anyway:* no weight, threshold or formula changed, but the sterling pool is the API's coverage, so adding three boroughs moved the national anchors (affordability p5 158,435 → 159,100, p95 720,241 → 716,131; growth bounds unchanged). **33 of 792 existing borough/persona scores move by exactly 0.1, 4 of 99 under `balanced`** (Haringey 6.1 → 6.0, City of London 4.2 → 4.1, Knowsley 7.6 → 7.7, Stockton-on-Tees 6.3 → 6.4). The worked example (§6) holds at affordability 0.3. (5) *API-only on judgement:* Greater Norwich joins `BACKEND_ONLY_CITIES` because the map half (chip, boundaries, stations, neighbourhoods) is not built. Its three scorecard pages are published under `/area/norwich/`, and the site's not-covered panel now links a borough's scorecard for every API-only city - Cardiff and Nottingham too - keyed on the ONS code postcodes.io returns.

- **2026-09-26 (documentation)**, **The COVID-year understatement is measured, not described.** DEFRA's 2021 Heathrow 55 dB Lden contour (75.6 km², measured from its GeoTIFF) against the CAA's 2024 model (148.4 km², ERCD Report 2501 Table 12): about half the normal-year area. Published in the legend, the API page and the Round 4 vintage limitation below the dB-to-score table, with the full table; `scripts/measure_covid_understatement.py --check` fails if any of those pages stops quoting the figures it holds. No score changes: it is a caveat, not a correction. The fitted corridor weight is marked provisional for the same reason, and every aircraft figure is now labelled an outdoor level.
- **2026-09-26 (v5.4)**, **The AIP derivation extended to the nine other UK airports.** (1) *Change:* every non-London UK city carried two hand-placed runway-centreline lines, and Manchester one pair for two runways. `scripts/build_flight_paths.py` now derives all eleven UK airports: finals from AD 2.12 thresholds and bearings and AD 2.19 glide angles, or, where a runway has no ILS (MAN 23L, CWL 12), the vertical path angle printed on its RNP approach chart - sourced, never a default; departures from SID coding tables at Birmingham and Newcastle. (2) *Surveyed, not assumed:* the plan recorded before this said all nine published coding tables; measured against AIRAC 2026-09-03, seven do not. Six publish conventional SIDs whose chart PDFs extract as fragments, and Teesside publishes none. Those departures are left undrawn rather than guessed, and are ROADMAP phase 2. (3) *Measured before deciding:* held-out error against DEFRA **1.431 → 1.431**, and the fitted weight is still **0.30** - DEFRA maps only the strip around each runway, where the old and new lines coincide, so this is a correctness change the yardstick neither rewards nor penalises, which is the case §4.5 anticipates. On 17,926 sampled live postcodes DEFRA did not measure, **5.2% move**, mean **−0.02**, and **0.3% by a point or more**, nearly all under the new Birmingham and Newcastle departures. (4) *Unaffected:* borough bands (114 of 114) and all 99 area pages; London's geometry is byte-identical to v5.3.
- **2026-09-26 (v5.3)**, **Flight-path corridors derived from the UK AIP; the corridor penalty fitted against DEFRA.** (1) *Defect:* London's corridors were hand-drawn. Four Heathrow lines named after the holding stacks ran from each hold straight to the runway - Ockham and Bovingdon due north-south into two east-west runways - although arrivals are radar-vectored from the holds onto a straight-in final, and the departure lines fanned off the runway end where the published routes run straight ahead before turning. Raised by a member of the public on 2026-09-25 ("look up the SIDs and arrival charts... nobody turns that early"); correct. (2) *Measured before deciding:* the corridor term lowered quiet for **48% of London's non-DEFRA postcodes**, by a mean 2.2 points where it applied (about 0.7 on the `balanced` headline). Against the DEFRA-measured postcodes, **removing corridors entirely improved the estimate in 6 of 7 testable cities** (London 1.97 → 1.54), and swapping in the correct AIP geometry at full weight made it *worse* (2.16), because the airport-distance and corridor terms double-count near every runway. The weight, not the geometry, drove the error. (3) *Change:* §4.5's corridors are generated from the UK AIP (AIRAC 09/2026) by `scripts/build_flight_paths.py` into both holders - every runway end's final approach to 3,000 ft on its published glide path, Heathrow's twelve Noise Preferential Routes from their AD 2.21 wording, London City's RNAV departures from their SID coding tables - and the corridor ladder is scaled by `CORRIDOR_WEIGHT = 0.3`, fitted on a train half of 26,233 DEFRA-measured postcodes across eight cities by `scripts/fit_corridor_weight.py`. (4) *Effect:* held out, the geometry tier's error against DEFRA falls **2.359 → 1.431** overall and in every city with enough postcodes to report; London's full-set figure, published on the API page, falls **1.879 → 1.320** with the signed bias **−1.742 → −0.146** (still on the pessimistic side). Postcodes DEFRA measured are scored from the raster and do not move; borough bands and borough scores do not move, being derived from runway centrelines separately (`build_aircraft_bands.py --check`, 114 of 114 unchanged). What moves is `quiet` on geometry-tier postcodes near a corridor, mostly UP, and the site's neighbourhood ranking, which scores on the same geometry. (5) *Guard:* `build_flight_paths.py --check` is blocking in preflight and reds if either holder is hand-edited away from `data/flight-procedures.json`; `test_corridor_weight_matches_the_site` compares the weight across the Lambda and index.html and asserts both site ramps READ it (proven red at 0.5 against 0.3); `fit_corridor_weight.py --check` is advisory (NSPL is gitignored) and reds if the shipped weight stops being the fit; `check_quiet_estimate_error.py`'s published-figure ceiling is tightened 2.2 → 1.5. (6) *Scope:* London only for geometry. The other UK cities keep their runway-centreline corridors, now at the fitted weight, until each airport is taken through the same AIP derivation; New York is outside the UK AIP and unchanged.
- **2026-09-16 (v5.2)**, **`growth` is anchored on the currency pool, not the city cohort.** (1) *Defect:* the dual anchor (§4.3) scaled each city's rising tail against ITS OWN fastest real-terms riser and its falling tail against its own steepest faller, so by construction one borough per rising city scored 10.0 and one per falling city 0.0 every month - 22 of 94 boroughs on a rail whatever their trend - and a 4-5 borough cohort's leader changing hands was a full-scale flip. The July 2026 roll made it visible the morning it landed: Hartlepool's nominal trend went +0.8% → +5.5% and its growth **0.0 → 10.0**; Newport +5.0% → +2.0% and 8.5 → 0.0; 78 of 99 `investor` scores moved on one ordinary monthly release. (2) *Measured before deciding:* the growth score was replayed month by month over 24 months of HPI (2024-08 to 2026-07, all 94 sterling boroughs, each month deflated by its own CPIH) under four designs. City cohort: mean month-on-month change **1.44**, 8.2% of transitions moving ≥5 points, within-city spread 8.79/10. National pool: **0.76**, 0.2%, 3.64. Three-month smoothed input on the city cohort: 0.95, 4.1% - the rails stay, and it publishes a trend that no longer equals HMLR's `Annual_Change`. Both together: 0.51, but with the smoothing objection. Same reasoning the product accepted for affordability at v5.0: *a narrow cohort manufactures spread it has not measured.* (3) *Change:* `max_trend`/`min_trend` are taken over every borough sharing the currency (`national_trend_bounds`, mirrored in `index.html`; the two API-only cities enter the site's pool through `BACKEND_ONLY_TRENDS`, maintained by `build_hpi_prices.py --write` beside their prices). The 5.0 = flat anchor is unchanged. `context.growthRankInCity` (`{rank, of}`, 1 = fastest real-terms riser of the city) publishes the within-city standing, as `priceRankInCity` did at v5.0. The comparison yardsticks (`benchmarks`, `/v1/changes` `marketContext`, the `why` workings) are the pool's, and one outside the borough's own city is labelled with it - "Trafford (Greater Manchester)". New York's USD pool is its own five boroughs, so nothing changes there. (4) *Effect, measured against v5.1 on the July data:* **`balanced` does not move** (growth weight 0.00); **`investor` moves on 56 of 99**, mean +0.11, largest Newport 4.2 → 6.0 and North Somerset 7.1 → 5.6; growth components at 10.0 go from 12 to 2, at 0.0 from 11 to 1; **cross-city inversions - a borough rising faster in real terms scoring LOWER growth than one rising slower - go from 651 of 4,371 pairs to 0.** The worked example (§6) is unchanged at growth 3.2, because Westminster is both London's and the pool's steepest faller; the published worst-case reproduction residual moved 0.0674 → 0.0721 and both documents now say "under 0.08". (5) *Guard:* `check_worked_example.py` derives the bounds through `national_trend_bounds` (it built a London-only list until now, which would have kept agreeing with a §6 quoting London's extremes after the engine stopped using them); `check_openapi_matches_engine.py` caught the new context key before the spec had it; `tests/borough-score-parity.mjs` agrees on 182 borough/persona pairs; `test_growth_is_anchored_on_the_pool_not_the_city` constructs a Teesside borough with a London borough's trend and asserts equal growth, and bounds the number of boroughs on either rail. Two tests that had borrowed London's fastest riser as "the" benchmark now construct their cohorts, because nationally that role belongs to a city with no previous vintage. (6) *Notice:* the signups register was read on the day - four rows, none a third party's key - so this entry is the record, as for v5.0 and v5.1.
- **2026-09-16 (no version change)**, **monthly vintage roll to July 2026 HPI, all twelve cities - the first roll inside a quarter.** `avgPrice`/`trend` moved to HPI 2026-07 in BOTH holders (177 of 188 fields; 83 of 99 prices), the deflator to ONS CPIH for July (3.1%, from June's 2.8%), and every area page was rebuilt. **The quarter key did not move.** `SNAPSHOT_VINTAGE` stays `2026-Q3` and the previous snapshot stays May, so `?compare=previous` and `/v1/changes` now explain May-to-July movement under the same quarterly framing; `SNAPSHOT_VINTAGE_LABEL` alone moved to "July 2026". Effects: **`balanced` barely moves** - 9 of 99 scores by 0.1 (48 affordability components moved, the largest Redbridge by 0.3 on a 3.0% price fall; the national band moved 158,231-717,369 -> 158,435-720,241) - while **`investor` moves on 78 of 99**, mean -0.24, because growth reads the month's 12-month trend and the July release re-ordered several small cohorts: Hartlepool +0.8% -> +5.5% nominal took Teesside's growth top spot (0.0 -> 10.0, investor 5.1 -> 8.5), Newport +5.0% -> +2.0% lost Cardiff's (8.5 -> 0.0). In real terms 29 of the 65 nominally rising boroughs are falling. The worked example (§6) holds at 5.0 with affordability 0.4 -> 0.3 and growth 3.6 -> 3.2. Two things shipped with it. (1) The twelve hand-written `Prices: HM Land Registry ... vintage` source lines are one DERIVED line, the shape v5.1 gave the growth line, and `build_hpi_prices.py --check` now asserts what `build_sources()` EMITS for every city rather than counting literals. (2) `marketContext.summary` on `/v1/changes` read the direction of SCORES off the direction of the TREND ("Most scores fell because the market fell"); July is the first pair where they disagree - mean trend -3.35% -> -3.42% while 14 of 33 balanced scores rose - so the closing sentence is now counted from the published tally and names the mechanism (affordability against the national band; balanced weights trend at 0.00). No weight, threshold or formula changed.
- **2026-09-15 (v5.1)**, **`growth` is scored on the real-terms price trend.** (1) *Defect:* `growth` read the nominal HPI 12-month change, so a borough whose prices rose 2.2% while CPIH ran at 2.8% scored above the 5.0 "flat" anchor and the panel said "rising", when its homes had lost value. Costed before deciding (`scripts/cost_real_growth.py`, 2026-09-13): at CPIH 2.8% for June 2026, **25 of the 77 boroughs the product called rising were falling in real terms**. (2) *Why nothing caught it:* nothing was wrong with the arithmetic - it was the definition; every gate compares the engine to itself or to the HPI source, both of which are nominal. (3) *Change:* `trendReal = ((1 + trend/100) / (1 + CPIH/100) − 1) × 100`, rounded once to 1dp and used as the growth input, with the cohort extremes taken over the same quantity. `context.priceTrendPct` is unchanged (nominal); `context.priceTrendRealPct`, `context.inflationPct` and `context.growthBasis` are new; the comparison block gains `previousTrendRealPct` and a step naming the deflation. The deflator is one entry per vintage (`CPIH_12M_PCT`: June 2026 2.8%, May 2026 3.0%) so `?compare=previous` deflates each vintage by its own month. **New York stays nominal** - no US series is held - and says so. The growth provenance line is now DERIVED per city, replacing thirteen hand-written strings of which twelve carried a literal "June 2026" that the July roll would have left stale. (4) *Effect, measured across 99 boroughs:* growth moves a mean −1.21, worst −7.0 (Cardiff, +2.2% nominal to −0.6% real against a cohort whose real fastest riser is barely positive); **78 of 99 `investor` scores move**, mean −0.53, largest Cardiff 6.8 → 4.1, Rotherham 7.4 → 5.0, Hartlepool 7.0 → 5.1. **No other persona moves** - growth is weighted for `investor` alone - and the worked example (§6) goes 4.0 → 3.6 on growth with every other component unchanged. (5) *Guard:* `scripts/check_worked_example.py` now re-derives growth (it never had) and checks `trendReal`; `build_hpi_prices.py --check` compares the current vintage's CPIH entry against the ONS series and fails on a vintage the table does not know; `tests/borough-score-parity.mjs` compares the `investor` persona as well as `balanced`, because balanced carries growth at 0.00 and could not see a site/Lambda disagreement on it. (6) *Caveat on comparisons:* `previousScore` is recomputed under v5.1 with the previous month's CPIH, so `scoreChange` isolates market movement as before. (7) *Notice:* measured on the day - the signups register holds no third-party key, so the 14-day notice is satisfied by this entry as the record, as for v4.0 and v5.0. It becomes binding the moment a first customer holds a key.
- **2026-08-30 (data correction, no version bump)**, **The EA flood mosaic was mis-georeferenced in 10 of 11 cities.** No formula changed, so the methodology version does not move; the INPUT was wrong and the published numbers with it. (1) *Defect:* `scripts/fetch_ea_flood_risk.py` clipped edge tiles to the city bounding box but requested **every tile at 2000x2000 px** whatever ground it covered, then mosaicked at a uniform 10 m/px. A 5 km-wide edge tile was therefore rendered at 2.5 m/px and pasted as if 10 m/px - **stretched up to 5x**, dragging real flood polygons kilometres out of position. **London was the worst affected, not a footnote**: 6 of its 12 tiles clipped, 5.00x. Only Nottingham's 40x40 km bbox is an exact multiple of the 20 km tile, which is why it alone was correct. Flood has scored since v3.9 (2026-08-26) and banded the map since 2026-08-11, so live scores, the map and the 99 baked area pages all carried it. (2) *Fix:* `tile_px()` requests each tile at its real extent, so every tile is genuinely 10 m/px and the mosaic's existing assumption becomes true; the city bbox is snapped to 1 km, so the division is always exact. Verified by simulating the tile grid **before any fetch**: all 11 cities tile their mosaic with zero holes and zero overlaps. The tile cache key had to gain the extent too - tiles were named by origin alone and `fetch_tile` skips on existence, so the stale renders would have been served to every later run. (3) *Two further defects in the same file, both absence-as-measurement:* Bristol's edge tile was cached **all-zero** from before the blank-render guard existed - 2000x2000 of code 0, "surveyed, no flood risk", over 220 km², exactly what that guard's own comment predicted would outlive the outage; and the mosaic initialised to `np.zeros`, where **0 is a real reading** meaning no risk, now `255` (Unavailable). The second was unreachable while a failed tile aborted the city, and became load-bearing the moment a partial mosaic was legal. (4) *A city is no longer abandoned for one bad tile:* Bristol and Teesside are each held by one near-all-sea tile the service renders blank - **verified at 10, 5.5 and 5 m/px rather than assumed**. Bristol's lies outside all four boroughs; Teesside's clips one corner of Redcar and Cleveland. (5) *Effect:* **37 of 81 boroughs moved and 13 changed band**, none lost. Sefton `floodMediumOrHighPct` **31.39 -> 0.27**, `high -> low`; South Tyneside 10.94 -> 0.11; Doncaster 24.38 -> 6.39. On the `environment` component: 27 of 81 moved by 0.05 or more, mean **+0.154**, largest rise **+1.90** (Sefton 5.40 -> 7.30 and South Tyneside 5.20 -> 7.10). **The correction runs in both directions** - Rochdale, Oldham and Bolton each fall 0.10, their real risk having been understated. At env's 0.14 balanced weight the mean headline effect is about **0.02** and the worst about **0.27**, so this is below §7's 0.5 material-change threshold on average and above it for two boroughs. **Teesside gained flood for the first time**, taking coverage from 81 to **86 of 91** on the site and the `partial` tier to empty. (6) *The gate, which is the durable half:* `build_borough_bands.py --check` could never see this - it re-derives from the same mosaic, so the two things it compares are the file and itself, and it reported agreement throughout. `scripts/check_flood_georef.py` asks the **Environment Agency's own GetFeatureInfo** what `risk_band` it publishes at a British National Grid coordinate and compares that to our raster. It asserts MEDIUM-OR-HIGH - the scored quantity, not the five-band code, because a 50 m polygon edge is well inside a 10 m pixel's tolerance - in **both directions**, since "where we say flood, the service agrees" passes a mosaic that has lost its polygons entirely. Blocking in preflight as a `net_check`. (7) *The gate's first version could not fail, and that is the lesson:* it passed the known-bad London mosaic 9 of 9. The obvious trap was anticipated and beaten - 93% of a mosaic is `none`, so samples are drawn from eroded class interiors - but the real one was not: measured against the pre-fix file, **the six interior tile blocks were byte-identical** and only the top row and right column had moved, so half the samples proved nothing. `spread_samples()` draws one sample per grid cell, **periphery first**, because a tiling error accumulates at the edges by construction; re-proven red at 20-60% across cities. A `MIN_COMPARED` floor was added after parallelising made the service throttle one class down to 3 of 6 reached - **a class that reached the service twice has not been tested, and must report INCONCLUSIVE rather than `ok`.** *When a defect is confined to a subset of a structure, a gate that samples the structure uniformly is diluted by the correct part.*
- **2026-08-29 (v4.0)**, **Road noise becomes the third scored `environment` input.** (1) *Defect:* road noise had been derived for every covered city since 2026-08-11, drawn as a map fill layer and reported by `/v1/environment`, and **nothing scored it** — the last input still measured-but-display-only, in a component whose other two had been wired in three days earlier. (2) *Fix:* `env` becomes air quality 0.45 / road noise 0.35 / flood 0.20, scoring `roadNoiseAboveWhoPct` on a ramp from 0% of a borough's postcodes over WHO 2018's 53 dB Lden road-traffic guideline (10) to 100% over it (0). Both ends are the natural limits of a share and the threshold defining it is WHO's. The top-level persona weights are **unchanged** — this re-composes the component, not the split. (3) *Field choice, measured:* `roadNoiseLdenMedian` looks the plottable one and is not — 41 distinct values against the share's 69, over an interquartile range of 1.7 dB, because a borough median of a 10 m raster averages the quiet streets into the arterials; they correlate at 0.931. Ramping the median 53→63 dB clamps 19 of 73 boroughs to a perfect 10. *"Continuous" was never the criterion; discrimination was.* (4) *Ramp choice, measured:* zeroing at the `high` band cut of 66.7% — mirroring what flood does with its own cut — clamps 11 of 73 to 0, because flood's distribution is crushed toward zero (median 1.05%) while road's median is 55.5%, the opposite shape. (5) *Floor raised from one input to two,* on a measurement: adding road noise lowers every borough that has road data and leaves untouched every borough that does not, so a borough missing an input rises by standing still. At a floor of one, the then-13 single-input boroughs would have moved from a median rank of 41 to **9 of 86** and Teesside would have held the top four places on one input of three. (6) *`env_single_input()` could not be the mitigation* — it is published as `environmentSingleInput` and read by **nothing**, the only other reference in the tree being a unit test asserting it is `false`; its docstring claimed it existed "so ranking surfaces can exclude them" and no ranking surface did. Same shape as `lineStatusAvailable`, 2026-08-27: **a field only its producer reads is not a fix.** It is now literal to its name, having previously been `0 < len(scores) < len(_ENV_FIELDS)`, which at three declared fields would report `true` for a borough with two. (7) *A recorded constraint that was not one:* Leicester and Teesside carried no road or flood band, and this document, `CLAUDE.md` and audit finding I6 all recorded that as a property of the data. Both fetch scripts are per-city against **England-wide** coverages, both cities are in England, both have boundary files, and neither was in `NO_ROAD_COVERAGE`/`NO_FLOOD_COVERAGE` — the rasters had simply never been fetched. Three of four landed; Teesside's flood is still outstanding on one near-all-sea tile that renders blank, which the C11 guard correctly refuses to cache. (8) *Effect:* median environment 8.00 → 6.65 over the 86 boroughs scored under both versions, mean −1.16, largest fall −2.10 (Darlington), largest rise **+0.50** (Sefton), 81 fell / 4 rose / 1 unchanged. Spread 2.9–8.2 across 90 published boroughs = **0.74 points** of total-score range at 0.14, above §7's 0.5 material-change threshold, so the 14-day notice provision applies; no third-party integrator holds a key, so this entry is the record. Cardiff's four boroughs are the only ones to *lose* the component, at 1 of 3 inputs. (9) *Coverage:* 85 `measured`, 5 `partial` (Teesside), 9 `unavailable` (NYC 5, Cardiff 4). (10) *Tests:* the three ramps and the floor gained their first direct unit tests (`EnvironmentComponentTests`, 18 cases) — v3.9 shipped `aq_to_score`, `flood_to_score`, `env_weights_for`, `env_component_scores`, `env_resolution` and `env_single_input` with no unit test between them.
- **2026-08-26 (v3.9)**, **Air quality and flood become a scored `environment` component.** (1) *Defect:* both datasets have been derived for every city since 2026-08-11, verified by `build_borough_bands.py --check`, drawn on the map and shown in the detail panel - and **neither had ever entered a score**. `flood` and `airQuality` sat in `plannedComponents`, so `/v1/score` was advertising as forthcoming two things it already held. The `airQuality` entry additionally named the **DEFRA Daily Air Quality Index** as its source, which was never what the loader reads; the loader's own docstring has carried a "WHY NOT DAQI" section since it was written, because a daily index at sparse monitoring stations is about today's weather as much as about the address. (2) *Change:* a fifth component, `environment`, weighted **air quality 0.65 / flood 0.35**, over the CONTINUOUS fields `airQualityWhoRatio` and `floodMediumOrHighPct` - **not** the three-band summaries beside them. Measured across all 91 boroughs, 68.1% of the air band and 63.7% of the flood band are the modal value, so scoring the bands would have put two-thirds of the country on one number; the continuous fields carry 60 and 69 distinct values. Both ramps anchor on **published thresholds** rather than the observed range: WHO 2021 guideline to the **UK legal limit for NO2** (40 ug/m3 = 4x the guideline), and 0% to the **10% EA Medium-or-High share** that §7.1 already uses as its `high` cut. §7.1's own rule - "no band is a percentile or a tertile" - is why; a cohort anchor cannot answer "all of them are bad", and would silently rescale every borough the next time a city is added. (3) *Weights:* every persona's other weights were multiplied by **0.86** and rounded to 2dp, so relative emphasis among them is unchanged - the same proportional redistribution v3.3 used when it removed growth. Two rows rounded to 1.01 and were corrected on the weight nearest its boundary (`balanced` quiet 0.33 -> 0.32; `laterlife` live 0.34 -> 0.33). `env` is **0.14 for six personas and 0.18 for `family` and `laterlife`**. Those two are the only weights in this document anchored on an **external health source** rather than on buyer-priority research: WHO and COMEAP both identify children and older adults as air-pollution sensitivity groups, and those two personas map onto that list without interpretation. The other six have no group-specific basis and stay at the baseline - a weight that differs without a published group behind it is an opinion wearing a number. The extra 0.04 came from each of those two personas' own remaining weights in proportion, so `family` stays liveability-led and `laterlife` quiet-led. (4) *Coverage, and a floor of ONE input:* **77 `measured`, 17 `partial`** (Leicester's 8, Teesside's 5 and Cardiff's 4, which have air quality and no flood coverage), **5 `unavailable`** - New York alone, since DEFRA and the EA are UK sources. Cardiff and Nottingham are derived **straight into the Lambda with no `borough-extra` entry**, which is correct rather than a gap: they are backend-only, so there is no site half to diverge from, and giving them one would trip `test_backend_only_cities_are_declared_not_discovered`, which fails a city that gains site data while still declared backend-only. The floor is one input rather than liveability's two because environment declares two slots, so one is half the promise rather than a quarter. (5) *The risk that floor accepts, stated rather than discovered later:* a single-input score is not merely less certain - **the absent input is not missing at random.** The 17 affected boroughs are inland Leicester, coastal Teesside and Cardiff, and flood is plausibly the input Teesside would score worst on. `context.environmentSingleInput` is therefore returned alongside `environmentResolution`, and ranking surfaces must exclude those boroughs from "best environment" comparisons: disclosure alone is insufficient for an **ordered list**, because a reader still sees the number at the top whatever caveat sits beside it. (6) *Effect:* component spread is **4.60-9.00 across 94 boroughs**, about **0.62 points** of total-score range at 0.14 - above the 0.5 threshold §7 sets for a material change. Wandsworth is the worked case: env 4.7 (its air is 2.42x the WHO guideline), balanced 6.5 -> 6.2, **with its other four components unchanged**, which is the invariant a proportional reweighting should produce. (7) *Two-holder work this required, and one defect it exposed:* the Lambda's borough records carried only the eight fields it scored, so the two ratios had to join `LAMBDA_FIELDS` and are now propagated by `build_borough_bands.py --sync-lambda` and compared by `tests/test_borough_data_parity.py`. The builder's `write_lambda` also handled quoted band strings only, and would have written a float as a string. **And it does not know the borough-name alias the parity test declares**: `borough-extra.json` keys `Barking`, the Lambda keys `Barking and Dagenham`, so the propagation silently skipped it - Barking and Dagenham would have been the one London borough with no environment score while its 32 neighbours had one. Caught on the first dry run (157 fields written, not 159). The alias is now declared in both places with `test_name_aliases_match_the_builder` failing if they drift. (8) *Test re-aims, both verified rather than re-pinned:* `test_wandsworth_balanced` 6.5 -> 6.2, and `test_compare_previous_london_borough` scoreChange 0.0 -> **-0.1** - the latter is **not growth leaking in**, it is affordability (price 660,000 -> 680,105, afford 6.7 -> 6.5) at an exact weighted delta of **-0.0540**, which reads as -0.1 now only because adding `env` moved where the 1dp boundary falls; `env` itself is identical across vintages, as a DEFRA/EA input should be. `test_explanation_names_the_direction_and_the_driver` was re-aimed **Ealing -> Harrow**, because the investor growth weight moving 0.40 -> 0.34 means Ealing's fall no longer survives rounding; 11 of 33 boroughs still satisfy all four of that test's assertions and the subject was chosen from that set rather than the assertions being softened. (9) *Inverted, not deleted:* `test_air_quality_does_not_enter_the_weighted_score` asserted the opposite of this release, and its comment gave the reason - "scoring it would change every score ever returned". That was a statement of the cost, not a permanent constraint. It now asserts the new contract, because a test left asserting a lifted constraint reads as evidence the constraint still holds. (10) *Notice:* this exceeds the 0.5-point threshold, so the **14-day advance notice applies**. Measured 2026-08-26: the signups table holds **two rows and both are the author's own** - the May test key and an August consumer signup - so there is **no third-party integrator to notify**, and this ships with this changelog entry as the record, the same basis as the ten methodology changes before it. The obligation is real and becomes binding the moment a first customer holds a key; it is not binding on an empty list.
- **2026-08-11 (v3.8)**, **The aircraft distance ladder is scaled by each airport's measured noise footprint.** (1) *Defect:* outside London and New York, a borough's aircraft `impact` band comes from a distance ladder (§7.4) calibrated on **Heathrow** and, until this release, applied to every other airport **unweighted**. The geometry was correct; the premise was not — it asserted that every airport was Heathrow-sized. The plainest consequence was **Stockton-on-Tees published as `severe`, the same band as Hounslow**, from Teesside International, which handles **173,006 passengers a year against Heathrow's 83.9 million**. That produced a borough-wide quiet of 0.0 and an overall score of 2.6. Liverpool, Leeds, Birmingham, Newcastle, Solihull and Cardiff carried smaller versions of the same penalty. (2) *Why the existing caveat was not a defence:* the generator's docstring described the ladder as "pessimistic and therefore survivable", the direction-of-error argument this document uses throughout. It does not hold once the magnitude of the error exceeds the thing being measured — a 485-fold overstatement is not a conservative estimate, it is a wrong number with a disclaimer attached. (3) *Rejected — passenger numbers:* the obvious scaling, and wrong twice. It stops discriminating precisely where these cities are (Birmingham, Bristol, Newcastle, Liverpool, Leeds Bradford and East Midlands all collapse onto one value), and it measures demand rather than emission: **East Midlands has the second-largest measured footprint of the twelve airports, on 3.2 million passengers**, because it is a freight hub whose night movements Lden weights by +10 dB, while **Gatwick is 0.475 on 40.9 million**. Passengers would have understated EMA roughly twofold, in one of the two cities added that same day. (4) *Change:* each airport's ladder is scaled by the area above **55 dB Lden** in its own **DEFRA Round 4** surface, expressed as an equivalent radius against Heathrow's — the published contour itself rather than a proxy for it. Heathrow is 1.000 by construction, so **no London borough moves**; New York uses curated bands and is untouched. Full table in §7.4. (5) *Near-field floor, added because the first attempt overshot:* scaling every rung moved 29 boroughs and moved **all 29 down**, flipping the error optimistic — the one direction §11 refuses. It put **Vale of Glamorgan on `low`**, the band for a borough with no airport within 50 km, when Cardiff Airport sits inside it; Liverpool and Leeds did the same. A borough holding any part of a published 55 dB contour is now floored at `moderate`, with distance measured to the borough **polygon** so containment reads as 0 km. (6) *Unmapped airports:* Cardiff (CWL) and Teesside (MME) fall below the threshold at which strategic noise mapping applies, so no footprint exists. Their ladders are floored at the smallest published footprint rather than extrapolated below it, and their `CITY_PROVENANCE` now says so instead of claiming a DEFRA measurement that does not exist. (7) *Greater Manchester:* its ten bands were hand-assigned when it was city #3, before the generator existed, and were the only site city's aircraft input no script could reproduce. Now derived; four of ten moved. (8) *Effect:* **31 boroughs across 11 city-regions move, every one upward, by +0.30 to +1.60.** Largest: Wirral +1.60; Walsall, Bradford, Gateshead, North Tyneside, Middlesbrough, Stockton-on-Tees, City of Bristol, Cardiff, Vale of Glamorgan, Manchester and Tameside all +1.10. Stockton-on-Tees moves 2.6 → 3.7. (9) *Guard:* `impact` was the **last score input with no script behind it**. `scripts/build_aircraft_bands.py` gained `--check` and `--write`, both covering the site holder and the Lambda holder, and `--check` is now a blocking preflight stage. It was proven able to fail on the real defect — 89 disagreements before the correction, 0 after — and it parses all **four** spellings of the borough record that exist across the two files, a parser knowing only one having silently read every borough as absent. (10) *Notice:* the API has no paying customers as at this date, so this ships with this changelog entry as the record.
- **2026-08-11 (v3.7)**, **`healthcare` derived nationally from the NHS Organisation Data Service.** (1) *Defect:* healthcare carries 0.10 of liveability and existed for **London and New York only**; every UK city-region outside London defaulted, and under `_LIVE_MIN_FIELDS = 2` a borough holding too few inputs published no liveability score at all. (2) *Change:* derived for all 81 boroughs from the ODS register of active GP practices and branch surgeries, banded on practices per head within a **500 m** radius of population-weighted points — chosen by measuring five radii, because 1 km put 68 of 81 boroughs in one band and never produced `moderate`. (3) *Source gotchas, both measured:* `epraccur.zip` returns 403, but the **ODS syndication API** works and needs no key; and the correct filter is `Roles=RO76`, not `PrimaryRoleId=RO76`, because a GP practice's *primary* role is RO177 — which is **Prescribing Cost Centre** and also covers hospices, care homes, courts and prisons, so using it would have inflated healthcare access invisibly. OSM Overpass was not needed, so no ODbL share-alike obligation was taken on. (4) *Effect:* boroughs with all four liveability inputs measured rise from **38 to 78 of 86**. (5) *Notice:* the API has no paying customers as at this date, so this ships with this changelog entry as the record.
- **2026-08-11 (v3.6)**, **`transport` derived nationally from NaPTAN.** (1) *Defect:* the same shape as v3.7 — transport carries 0.25 of liveability, the largest of the four after schools, and was curated for London and New York alone. (2) *Change:* derived for all 81 boroughs from **NaPTAN** (Great Britain coverage), banded on stop density. (3) *Effect:* **52 of 86 boroughs move by more than 0.05**, and **Cardiff becomes scoreable for the first time** — its four boroughs previously held `crimeRate` alone, one input, below the two-input floor. The UK city-regions move from 2 of 4 liveability inputs measured to 3. **Nottingham did not move**: Broxtowe, Gedling and Rushcliffe gained transport but hold nothing else, education being an upper-tier county function so Progress 8 publishes for Nottinghamshire rather than for them. (4) *Notice:* the API has no paying customers as at this date, so this ships with this changelog entry as the record.
- **2026-08-25 (no version change)**, **quarterly vintage roll to June 2026 HPI, all twelve cities.** The first roll performed with the generalised `build_hpi_prices.py --write` (previously London-and-trend-only). All `avgPrice`/`trend` values in BOTH holders moved to HPI 2026-06; London's previous-vintage snapshot now carries the May values so `?compare=previous` and `/v1/changes` explain May-to-June movement; the 99 area pages were rebuilt on the new vintage. Effects: the London mean trend improved -3.35% to -3.03%, falling boroughs 20 to 19, the growth benchmark moved from Waltham Forest (+3.1%) to Barking and Dagenham (+4.3%), and the steepest faller from City of London to Westminster (-25.4%). One code fix shipped with it: the market-context summary's tail asserted "the market fell" unconditionally and is now direction-aware - this was its first rising quarter. No weight, threshold or formula changed.
- **2026-08-10 (no version change)**, **London's `trend` corrected to HM Land Registry HPI; the 2026-07-24 refresh had rolled prices only.** (1) *Defect:* the v3.2 entry below states that "all 33 London borough `avgPrice`/`trend` values refreshed to the May 2026 UK House Price Index". Only `avgPrice` did. Measured 2026-08-10 against the HPI Average-prices series: London's 33 prices match **May 2026 at 33/33**, and its 33 trends match **no month of the series at all** — the best any month achieves is 4 of 33, which is the collision rate expected of a one-decimal value. Greater Manchester, added later in one pass, matches May 2026 on **both** fields for all ten boroughs. So the two cohorts drew `growth` from different sources while `CITY_PROVENANCE` told `/v1/score` consumers both were "HM Land Registry House Price Index (HPI), annualised price trend, cohort-relative". (2) *Why nothing caught it:* `avgPrice` and `trend` exist in **two holders** — `BOROUGH_DATA_RAW` in `index.html` and `LONDON_BOROUGHS` in the score Lambda — and `tests/test_borough_data_parity.py` compares the *liveability* inputs only, so neither holder was checked against a source or against the other. The site and the API agreed with each other throughout, both being wrong in the same way, which is the failure mode §11 keeps returning to. (3) *Change:* all 33 trends set to HPI 2026-05 `Annual_Change`, in both holders, by `scripts/build_hpi_prices.py --write`. No weight, threshold or formula changed — only the input the existing formula reads — so the version is unchanged. (4) *Effect:* the cohort's trend range narrows from −28.2%…+5.0% to **−28.1%…+3.1%**, and boroughs carrying negative 12-month trends rise from fourteen to **twenty**. 18 of 33 boroughs move by ≥0.5 growth points, mean absolute change 0.84, mostly downward — the held trends were optimistic against HPI. Largest: Hackney 7.8 → 5.2, Southwark 8.8 → 6.5, Greenwich 7.3 → 5.2. Distinct growth values fall from 28 to 21 because the corrected cohort is more tightly clustered. **Because v3.3 weights `growth` for `investor` alone, no other persona's total moves.** (5) *Guard:* `scripts/build_hpi_prices.py --check --all` is now a blocking preflight stage covering both cities and both fields, keyed on **ONS area codes rather than names** — name matching has produced five separate failures here, each of which read as missing data rather than as a spelling difference. It is proven able to fail, having gone red on this defect at 0/33 before the correction, and `--write` refuses to modify either holder unless every borough resolves, so a half-applied correction cannot be committed looking complete. (6) *Caveat on comparisons:* the previous-vintage table is unchanged, so a `?compare=previous` request spanning this release mixes a source correction with real market movement. One-off at this boundary. (7) *Notice:* the API has no paying customers as at this date, so this ships with this changelog entry as the record.
- **2026-08-03 (no version change)**, **API flight-path geometry trimmed to match the audited site set.** (1) *Defect:* the 2026-05-07 trim, which scoped each London corridor to its noise-relevant final-approach / initial-departure portion and was audited against the DEFRA Lden raster by `scripts/audit_flight_paths.py`, was applied to `index.html` and to the audit script but **never to the score Lambda**. For three months `/v1/score` carried **85 waypoints across 12 corridors** against the site's **50 across 10**, including two entire corridors (`Approach N`, `Approach S`) the audit had removed. (2) *Consequence:* the quiet formula takes the distance to the nearest waypoint, so surplus geometry can only ever add noise. Measured across **7,239 live London postcodes**: site and API disagreed on `quiet` for **2,503 of them (34.6%)**, and the API was the noisier side in **100%** of the disagreements. (3) *Which side was authoritative was not a judgement call:* `scripts/audit_flight_paths.py` states in its own header that it mirrors `index.html` "as of 2026-05-07 (after the trim)", and its geometry is identical to the site's across all ten corridors. The Lambda was simply never updated. (4) *Effect on published scores:* `quiet` rises by **1.0 to 4.0** for that 34.6% and **falls nowhere**. No weight, threshold or formula changed - only the geometry the existing formula reads - so the version is unchanged. (5) *Guard:* `test_flight_path_geometry_matches_the_site` and `test_airports_match_the_site` compare the Lambda against `index.html` directly and were verified to fail by restoring one trimmed corridor. Nothing could previously have caught this: the pytest suites only ever read the Lambda and Playwright only ever reads the site, so each half stayed self-consistent while disagreeing with the other. (6) *Residual:* heliports are now the only site/API difference, documented in §4.5 and confirmed on five probes. (7) *Notice:* the API has no paying customers as at this date, so this ships with this changelog entry as the record.
- **2026-08-03 (no version change)**, **DEFRA raster tier quarantined; quiet falls back to Haversine.** (1) *Defect — RESTATED 2026-08-03, second pass:* this entry originally said "the loaded sample table was invalid". **That was wrong.** The raster is the genuine DEFRA aircraft Lden map (EPSG:27700, 10 m, values to 88.9 dB, loudest cells exactly on Heathrow's two runway centrelines and London City), the loader's projection is correct, and sampling at correctly projected coordinates reproduces the stored values exactly. The real defect is **coverage**: aircraft contours are localised lobes covering 6.2% of the grid, so 89.5% of London postcodes fall outside them, and the loader filled every one with 35 dB — rendering *not measured* as *perfectly quiet* and putting 98% of London on a single value. Measured over 22,622 live postcodes. The tier had been serving production since ~26 July. `london-flight-map-noise-raster` stores **58.2 dB Lden for TW6 1AP — a postcode inside Heathrow Airport** — against DEFRA Round 4 contours above 75 dB near the runways, and stores an identical, exactly round **35** for postcodes as distant as E1 8BL and N4 1AA, which is a background fill rather than a sample (DEFRA maps only to the 55 dB reporting threshold, so *no data* was written as though it meant *quiet*). (2) *Consequence:* through the §4.1 bands (<55 → 10.0, <60 → 7.5) those are the only two outputs the table can produce, so `quiet` carried **two distinct values across the whole of London** and erred **optimistic** — the one direction a noise product cannot be wrong in. Responses could self-contradict, reporting `noiseImpactBand: "severe"` beside `quiet: 10.0` (TW7 5QD). It also meant the consumer site, which has always computed Haversine client-side, published different numbers from the API for the same postcode: SW1A 1AA scored **7.1 via the API and 5.2 on the site**, with `afford`, `growth` and `live` agreeing to the decimal. (3) *Change:* `RASTER_TIER_QUARANTINED` bypasses tier 1, so every postcode with a centroid resolves on the Haversine tier already documented in §4.5. (4) *Effect:* scores fall wherever the raster inflated them — Heathrow **7.5 → 0.0**, Hounslow **7.5 → 1.0**, Finsbury Park 10.0 → 6.0. Both tiers were already documented and no weight, threshold or formula changed, so the version is unchanged; only which documented tier answers has changed. (5) *Guard:* `test_airport_postcode_is_never_scored_as_quiet` stubs the table with the real stored value and asserts Heathrow scores ≤ 3.0, verified to fail at 7.5 with the quarantine lifted. The assertion is **absolute, not comparative** — "Heathrow beats Finsbury Park" passes on the broken data (7.5 vs 10.0), which is why the collapse survived a week. A second test asserts quiet yields ≥3 distinct values from Heathrow to Bromley, the same guard the growth floor and the schools bands each needed. (6) *Root cause — RESOLVED 2026-08-03:* this entry originally read "`scripts/load_defra_raster.py` is unfixed. Suspects: a CRS mismatch (British National Grid vs WGS84)…". **There is no loader bug.** The nodata fill was deliberate and documented, added to stop postcodes near an airport but outside any contour falling through to Haversine and scoring as loud (Twickenham was the trigger). The loader now skips uncovered postcodes so they fall through as the §4.5 chain intends, and the Lambda treats a stored 35.0 as a miss — safe as a sentinel because the raster's minimum real value is 40.0 dB. **Two things still gate lifting the quarantine:** the stored rows still hold the old fill, and TW6 1AP has a *genuine* 58.2 dB reading that §4.1's bands score as quiet 7.5 — an airport rated "fairly quiet" — against a WHO 2018 aircraft guideline of 45 dB Lden. The open question is the band mapping, not the data. (7) *Notice:* the API has no paying customers as at this date, so this ships with this changelog entry as the record.
- **2026-07-31 (no version change)**, **Provenance stated per city.** (1) *Defect:* the `sources` array and `sourceBreakdown` object were single module constants emitted on every response regardless of the city scored. Every New York response therefore credited MHCLG, HM Land Registry, ONS, the Home Office, DfE, TfL, NHS and DEFRA, under **Open Government Licence v3.0** — a UK Crown-copyright licence — for data the codebase itself documents as NYPD CompStat-derived and curated from New York sources. None of those bodies has a New York remit. This was live in production, and it is the precise error the adjacent `_postcode_source_line()` exists to prevent: crediting a source on configuration rather than on what actually answered. (2) *Change:* provenance resolves per city from a `CITY_PROVENANCE` registry. New York credits its own sources — NYPD CompStat-derived crime rates and curated borough price and noise data — and states that OGL does not apply to it. An unknown city returns a "not recorded" line instead of inheriting London's. Batch responses spanning several cities label each line with the city it belongs to. (3) *Effect on scores:* **none.** No weight, threshold or formula changed and every score is byte-identical, which is why this carries no version bump — bumping would tell integrators to re-run for movement that does not exist. (4) *Guard:* a city that is scoreable but has no provenance entry now fails `test_every_city_has_its_own_provenance`, so a future city cannot inherit another's sources by omission.
- **2026-08-02 (v3.5)**, **Schools re-sourced; three crime rates corrected.** (1) *Defect A, schools:* the input was a four-value vocabulary (`outstanding`/`excellent`/`good`/`mixed` → 10/9/6/3) documented as "anchored to the Ofsted distribution". It was not. Checked against the Ofsted management-information release (as at 30 June 2026, 21,957 schools), **no threshold on "% Good or Outstanding" reproduces the stored bands** — `excellent` spanned 90.9–100% and `good` spanned 83.3–100%, so **Westminster at 100% was banded `good` while Richmond at 100% was banded `excellent`**, and Camden was banded `excellent` while its pupils made *below*-median progress. The bands were editorial. Worse, the measure behind them had been withdrawn: Ofsted abolished single-word overall-effectiveness grades in **September 2024**, only ~44% of schools still carry one, that remainder is precisely the not-yet-reinspected (so it is shrinking *and* non-random, with Westminster at n=25 and the City of London at n=1), and **87.2%** of it is Good or Outstanding — a measure that barely separates places. The renewed framework replacing it covered **0.4%** of Greater Manchester schools and 0.0% of sampled London boroughs, with an incompatible vocabulary. (2) *Change A:* schools now uses **DfE Key Stage 4 Progress 8, 2022/23, at local-authority level**, scored continuously by `school_score(p8) = clamp(5.0 + 5.0 × p8, 0, 10)`. Progress 8 is defined so the national average is ~0.0 and ±1.0 is a full grade per subject against pupils with the same KS2 baseline, so the anchors are **external constants, not cohort extremes** — comparable across areas and across vintages. Nothing clamps; London and Greater Manchester span 2.55–8.20. Being intake-adjusted also stops school quality re-importing the affluence already priced into `afford`, which raw Attainment 8 would have done. (3) *Effect A:* London moves from **2 distinct schools sub-scores to 25**. Wandsworth's headline moves 6.7 → 6.4 (banded `excellent`, measures P8 +0.33 against a London median of +0.30); Camden 7.8 → 7.1. (4) *Defect B, crime:* three boroughs carried values compressed to fit inside `CRIME_TO_SCORE`'s 50–200 band rather than drawn from source — **Westminster held 175 against an actual 355.5**, Kensington and Chelsea 95 against 145.8, Camden 130 against 173.3, all three understated. (5) *Change B:* corrected against **ONS *Crime in England and Wales: Police Force Area data tables*, year ending March 2026, Table C4**. **[Corrected 2026-08-03: this entry originally claimed "the other 29 boroughs already agreed with that release within 10 per 1,000 and are untouched". That was generalised from three spot checks and was false — 29 of 33 disagreed with the cited release, seven by more than 10 per 1,000. See the 2026-08-03 entry.]** This was a tail correction of three boroughs, **not a vintage roll**; the remaining 29 were re-verified and corrected the following day. The 50/15 band is unchanged: tested on true figures it clamps once in 43. (6) *Vintage warning:* Progress 8 **cannot be calculated for 2024/25 or 2025/26** — those cohorts sat KS2 in the cancelled 2020 and 2021 windows — and DfE announced in April 2024 that there is no replacement, so 2022/23 is the terminal vintage until 2026/27 publishes. (7) *Disclosure:* responses now carry `context.liveResolution` (measured / partial / unavailable) so a defaulted component cannot read as a measurement, and `comparisonUnavailable` where no prior vintage exists. (8) *Notice:* the API has no paying customers as at this date, so this ships with this changelog entry as the record.
- **2026-07-31 (v3.4)**, **Growth rescaled to a dual anchor.** (1) *Defect:* the v3.2 formula `clamp((trend / max_trend) × 10, 0, 10)` scaled against the fastest riser alone, so every falling borough floored at 0. **Fourteen of the thirty-three London boroughs shared that one value** — Ealing at −0.3% scored identically to the City of London at −28.2% — and the API published a caveat conceding that growth "cannot tell a slight dip apart from a steep fall". A component that cannot distinguish a 0.3% dip from a 28% collapse is not measuring anything across 42% of the cohort. (2) *Change:* growth now anchors a flat market (0% trend) at **5.0**, scales rising boroughs across 5–10 against the fastest riser, and falling boroughs across 5–0 against the steepest faller, each tail to its own extreme (§4.3). The tails are scaled separately because London's −28.2%…+5.0% spread would otherwise compress every rising borough into the top sixth of the scale. (3) *Effect:* the London cohort moves from 17 to **28 distinct growth values**, and only the steepest faller now sits on the floor. Falling boroughs rise (Tower Hamlets 0.0 → 3.0, Kensington and Chelsea 0.0 → 3.3, Westminster 0.0 → 1.3); rising boroughs rise more modestly (Southwark 7.6 → 8.8); Waltham Forest holds 10.0. **NYC moves more sharply** because its whole cohort is rising and now scores against the 5.0 flat anchor rather than against its own fastest riser: Manhattan 3.6 → 6.8, Staten Island 5.5 → 7.7. (4) *Headline impact:* because v3.3 already set `growth` to 0.00 for every persona but `investor`, **no persona except `investor` sees any change to its total score** — the component is published but unweighted. `investor` weights growth at 0.40, so its totals move materially, and the previously live sub-zero neighbourhood-view defect (City of London computing −56.4 on a 0–10 scale) is resolved by the same change. (5) *Explanations:* `why.workings` and the prose steps were rewritten to describe the anchor and name the steepest-fall benchmark; the retired floor caveat is gone and a regression test now asserts it cannot return. (6) *Notice:* the API has no paying customers as at this date, so this ships with this changelog entry as the record.
- **2026-07-30 (v3.3)**, **Growth weighted for `investor` only.** (1) *Rationale:* growth accounted for **87% of all score movement** in the Q1→Q2 refresh; excluding it, the largest change across the 33 boroughs was 0.62 points. Nothing physical about any borough had changed. The other three components describe durable attributes of a place; price growth is a mean-reverting market series that §4.3 already states does not predict future returns, so averaging it into a property-quality score let market noise churn a number users read as stable. (2) *Change:* `growth` is 0.00 for every persona except `investor` (unchanged at 0.40). Each persona's former growth weight was redistributed across its remaining three components in proportion, so relative emphasis is unchanged. (3) *Effect:* scores rise where a floored growth component was dragging a place down — Wandsworth moves 5.3 → 6.7 under balanced weights — and quarter-over-quarter movement collapses to ≤0.6 points, which is the honest reading: these places did not change. (4) *Transparency:* the growth component is still computed and published, and responses now carry a `why.unweighted[]` block reporting movement in factors that carry no weight for the requested persona, so a moving market is never silently dropped. (5) *Notice:* the API has no paying customers as at this date, so this ships with this changelog entry as the record.
- **2026-07-24 (v3.2)**, **Quarterly price refresh + growth clamp.** (1) *Data:* all 33 London borough `avgPrice`/`trend` values refreshed to the May 2026 UK House Price Index after the quarterly check found 28 boroughs deviating ≥3% from the 2026-Q1 snapshot (largest: Haringey +16.3%, City of London −26.2%; fourteen boroughs now carry negative 12-month trends — the snapshot predated the market turn). (2) *Formula:* the growth component is now clamped to 0–10 (§4.3). The original rising-market formula produced sub-zero components — and in three boroughs sub-zero total scores — once negative trends entered the cohort, violating the documented 0–10 scale. Negative trend now floors at growth = 0. (3) *Effect:* under default balanced weights, 24 borough scores move by more than 0.5 — overwhelmingly downward, dominated by the growth signal turning. Per the notice policy this qualifies for 14-day advance customer notice; the API has no paying customers as at this date, so the change ships with this changelog entry as the record. (4) London affordability cohort bounds moved (max now ~£1.256M Kensington and Chelsea; min ~£361k Barking and Dagenham).
- **2026-07-23 (v3.1, no version bump)**, **Data-vintage note + consumer-surface honesty pass — no scoring changes.** (1) §7 now records explicitly that DEFRA Round 4 (2022) remains the latest official strategic noise mapping round as of July 2026, mirrored by a note in the consumer site's aircraft-noise legend. (2) The consumer site's detail-panel source badges for the air-quality and flood layers were corrected from "DEFRA DATA"/"EA DATA"/"EPA DATA"/"FEMA DATA" to "borough-level rating (curated)": those two map layers colour boroughs from a curated borough-level classification (`data/borough-extra.json`), not from live DEFRA/EA/EPA/FEMA rasters. The aircraft-noise layer's DEFRA attribution is unaffected (that layer genuinely renders the Round 4 Lden raster). API scoring inputs and formulas are unchanged.
- **2026-05-07 (v3.1, no version bump)**, **Consumer-side data integrity sweep — no scoring formula changes.** Two material changes worth noting in this doc despite the scoring engine being unchanged: (1) Live OpenSky aircraft tracking removed end-to-end from the consumer site and prototype pending a written licensing agreement with OpenSky (their terms require one for any operational use, including consumer surfaces). The B2B API was never affected — `/v1/score` aviation context comes from DEFRA Round 4, not OpenSky. (2) `FLIGHT_PATHS` polylines used by the consumer-site visualisation and the v3.0 Haversine fallback have been trimmed to the noise-relevant final-approach / initial-departure portions only (~10-22 km from runway), audited against the DEFRA Lden raster via `scripts/audit_flight_paths.py`. Score values are unchanged for postcodes resolved via raster (v3.1 happy path); Haversine-fallback postcodes (outside the DEFRA bbox) may see modest changes where they were within range of the trimmed-off long-distance segments. METHODOLOGY_VERSION not bumped because the algorithm is identical and no anchors moved.
- **2026-05-05 (v3.1)**, **NYC ZIP centroids + DEFRA raster scaffold.** Two enhancements:
  (1) NYC ZIPs now have static centroid lat/lon for ~110 ZIPs (sourced from consumer-site `NYC_AREA_MAP`). NYC postcode queries now use the per-postcode Haversine tier (v3.0 algorithm) instead of borough-aggregate. Within-borough variation now works for NYC: 11201 (DUMBO) → quiet 8.0; 11375 (Forest Hills) → quiet 2.0; etc.
  (2) DynamoDB table `london-flight-map-noise-raster` deployed with IAM read access from the score Lambda. The Lambda's resolution chain now checks the raster table first; falls back to v3.0 Haversine when empty/missing. New `context.quietResolution` enum extended to `'raster' | 'postcode' | 'borough'`. The data load is a one-shot ops task documented in `scripts/load_defra_raster.py` (downloads DEFRA GeoTIFF + ONS NSPL, samples at postcode centroids, writes to DynamoDB; ~1 hour runtime). The Lambda is forward-compatible, loading raster data automatically upgrades quiet scores without API changes.
  No change to scoring formulas; the algorithm is identical to v3.0. Lambda METHODOLOGY_VERSION bumped to 3.1.
- **2026-05-05 (v3.0)**, **Per-postcode Haversine quiet scoring.** Material change to the Quiet component: when the API receives a UK postcode (resolved to lat/lon via postcodes.io), the Quiet score is now computed at postcode resolution using Haversine distance to airports and flight-path geometry. Same algorithm the consumer site has used for 290+ neighbourhoods since launch; ported to the API. New §4.5 documents the formula, airports tracked (5 London + 4 NYC), and flight-path geometry (12 London corridors + 8 NYC). Worked example in §6 updated: SW11 1AA balanced score moves from 6.1 (borough) to 6.7 (postcode) reflecting that Battersea is south of major LHR corridors. Borough Lden band remains in `context.noiseImpactBand` for transparency but no longer affects the score when postcode lat/lon is available. NYC scoring still uses borough-aggregate (ZIP centroids are a v3.1 enhancement). New `context.quietResolution` field indicates whether the score used `'postcode'` or `'borough'` resolution. v2.1 borough-only scoring remains accessible via `?methodology=2.1` for customers in their 14-day grace period (per §16). Roadmap to v3.1: full DEFRA Strategic Noise Mapping raster sampling at postcode centroid (1 day + overnight batch).
- **2026-05-05 (v2.1)**, **Stronger source anchoring + benchmark alignment.** Tier-1 audit-protection edits: softened Ofsted distribution percentages (replaced specific 14/71/12/3 with 14-16 / 70-73 / 8-12 / 2-3 ranges) and linked to live Ofsted statistics page; clarified crime-rate denominator (ONS mid-year residential population estimates) and linked to live ONS *Crime in England and Wales* bulletin; replaced specific Climate X £21M figure with "institutional Series A funding"; softened Rightmove 2023 family-buyer survey citation to general "Rightmove, Zoopla, and RICS" reference. Reference URLs verified against current government domains. **New benchmark anchors added**: HM Land Registry House Price Index (HPI) for Affordability/Growth, EU Environmental Noise Directive 2002/49/EC as the regulatory foundation for DEFRA noise mapping, English Indices of Deprivation (IMD) as a methodologically-aligned reference for Liveability, Care Quality Commission (CQC) as the v3.0 roadmap anchor for Healthcare. New §11 paragraph on methodological alignment with established UK indices. NYC ZIP-to-borough resolution shipped (~182 ZIPs); §2 updated. No change to scoring values.
- **2026-05-05 (v2.0)**, **Iron-clad rewrite.** Every numeric threshold and scoring weight anchored to a published source or explicitly-acknowledged editorial decision. Added: dB Lden band justification with WHO health thresholds, Ofsted distribution anchoring for school scores, ONS crime rate calibration for crime formula, TfL PTAL approximation for transport, references section. Liveability sub-weight rationale documented. Persona preset rationale documented. New §11 "Editorial choices and why they're not arbitrary" enumerates every editorial decision. NYC borough support documented. No change to scoring values themselves.
- **2026-05-05 (v1.1)**, Added geographic coverage, worked example, suitability section, bias considerations, comparison to alternatives, API contract section. Component formulas explicit. Data refresh policy documented. No change to scoring outputs.
- **2026-05-05 (v1.0)**, First published methodology document.
