# Operations Runbook — Underflight

Operational procedures for running, monitoring, recovering, and debugging the
production Underflight stack. Audience: future-you, an SRE-shaped reviewer
during enterprise due-diligence, anyone covering for the founder.

Companion to:
- `SECURITY.md` — security posture, incident response, GDPR / SAR procedure
- `AUDIT_REPORT.md` — open audit items + triage
- `LICENSING.md` — data sources + sub-processors
- `AWS_BILLING_ALARM_SETUP.md` — one-time billing-alarm setup runbook
- `backend/template.yaml` — SAM/CloudFormation source of truth

---

## 1. Production Topology

| Layer | Resource | Region |
|---|---|---|
| CDN | CloudFront `EGSSPJKLFL33M` | global |
| Static origin | S3 `london-flight-map-frontend` | eu-west-2 |
| API edge | API Gateway `2gjfdzg20c` | eu-west-2 |
| Compute | **8** Lambdas (`score`, `chat`, `signup`, `favourites`, `epc`, `sold_prices`, `transport`, `nhs`) | eu-west-2 |
| State | **4** DynamoDB tables (signups, noise-raster, **postcodes**, favourites), all on-demand | eu-west-2 |
| Secrets | `EPC_BEARER_TOKEN` via SAM `NoEcho` parameter; `.env` locally | local + CFN |
| Custom domain | `underflight.app` → CloudFront | DNS at registrar |

API Gateway endpoint: `https://2gjfdzg20c.execute-api.eu-west-2.amazonaws.com/prod/`
CloudFront URL: `https://d1oe4ftwutjpf.cloudfront.net` (canonical: `https://underflight.app`)

---

## 2. Routine Deploys

**A vintage roll (HPI monthly, crime annually) deploys through
`sh scripts/deploy_hpi_roll.sh`** (added 2026-09-16): backend first, then the
freshness gate, then the Makefile's web / area / meta recipes, then origin
verification (drift, score sanity, site == API, the s6 postcode). It does NOT
run `demo-deploy` - a methodology change alongside a roll usually touches
`openapi.yaml`, and that is how v5.2 left one surface behind until it was run
by hand. Read the drift line at the end and run what it names.

**The Makefile is the single holder of every deploy command; this section
used to duplicate them and drifted (rewritten 2026-09-13).** Measured against
the Makefile that day, the copy here uploaded `index.html` with no
`Cache-Control` (the 2026-09-08 fix never reached it), uploaded `privacy.html`
to the flat `privacy` key - a dead object, since the CloudFront function
rewrites `/privacy` to `privacy/index.html` - and sourced `../.env`, which
does not exist. A runbook that mirrors a Makefile is wrong within a month;
one that names the target is not.

**Frontend** - every publicly-served file has a target, and each sets the
`Cache-Control` it needs (`no-cache` on every hand-edited page and the OpenAPI
spec, `public,max-age=3600` on the 100 generated area pages, a year on the
version-pinned fonts):

```bash
make web-deploy-all        # fonts first (load-bearing), then every target below
make web-deploy            # the map (index.html -> /map/), privacy, pricing, changes, terms, api/, js/ (api-base.js + every js/*.mjs)
make data-deploy           # data/*.json incl. borough-extra.json + stations.json (no-cache)
make pwa-deploy            # manifest, sw.js, icons
make demo-deploy           # score-demo/ incl. openapi.yaml and vendored Swagger
make prototype-deploy      # prototype/index.html
make meta-deploy           # robots.txt, sitemap.xml, .well-known/
make area-deploy           # area/ - 100 pages, sync --delete, invalidates
make open-data-deploy      # open-data/ - the page + the borough CSV (the new front page reads the CSV)
make bay-area-deploy       # bay-area/ - the Bay Area flight-path page + its noise picture
make talks-deploy          # talks/ - sync the write-up PDFs + index.html (standalone, not in web-deploy-all)
make home-deploy           # THE FRONT PAGE (home/index.html -> /), /reports/ + /reports/street/, the /preview/ forwarding pages, js/*.mjs. AFTER web-deploy (2026-10-06)
```

(This list named eight targets and omitted `open-data-deploy` and
`bay-area-deploy` until 2026-10-03, when `preview-deploy` was added - count
the `.PHONY` lines in the Makefile rather than trusting it. `preview-deploy`
became `home-deploy` on 2026-10-06.)

**THE FRONT DOOR MOVED ON 2026-10-06.** `/` is the front page
(`home/index.html`, uploaded by `home-deploy`) and the full map is at `/map/`
(`index.html` is still its source, uploaded to `map/index.html` by
`web-deploy`, which no longer writes the root key). **Order: `web-deploy`
BEFORE `home-deploy`** - the front page links to `/map/` everywhere, and run
the other way round there is a window in which those links 404. `pwa-deploy`
after both: `sw.js` v1.0.37 precaches `/map/` best-effort, outside the
atomic list, so a missing `/map/` cannot stop the worker installing.

**ORDER: `data-deploy` BEFORE `web-deploy` when both are run (2026-09-19).**
`web-deploy` uploads AND INVALIDATES `index.html`, and the page fetches
`data/stations.json` and the two aircraft-quiet files on search intent. Run
web first and there is a window, between the two invalidations, in which the
live page asks for a file the origin does not yet have - on 19 Sep that was a
404 on `stations.json`, which renders as "station list could not be loaded"
on every search. Reversed there is no window: the page that is live does not
reference the new file at all. Use `python scripts/make.py data-deploy
web-deploy` (it honours argument order; `--dry-run` shows the sequence).
`web-deploy-all` follows the same order since 2026-09-25 (`fonts-deploy`,
then `data-deploy`, then `web-deploy`), asserted by `tests/test_make_runner.py`.

`make` is not on PATH in Git Bash on the dev machine: run the same targets as
`python scripts/make.py <target>` (since 2026-09-18; `--dry-run` prints the
expanded commands, and it sets `MSYS_NO_PATHCONV=1` itself). The manual
equivalents in `CLAUDE.md` under "Build & Deploy" are the reference for what
each target does; if you do retype one, `export MSYS_NO_PATHCONV=1` before any
`cloudfront create-invalidation` or Git Bash rewrites the paths. **Verify from
the origin, never from the exit code:**
`sh scripts/check_deploy_drift.sh` compares 133 surfaces and asserts a
revalidating `Cache-Control` on all 11 pages.

**Backend** (Lambdas + APIGW + DDB) - `.env` is at the repo ROOT, and the
whole block is one invocation because the Bash tool keeps the working
directory between calls but not the environment:

```bash
set -a && source .env && set +a && \
  cd backend && rm -rf .aws-sam && \
  AWS_PROFILE=flightmap sam build && \
  AWS_PROFILE=flightmap sam deploy --parameter-overrides \
    EpcBearerToken="$EPC_BEARER_TOKEN"
```

Always `rm -rf .aws-sam` first — stale build dirs will silently deploy old
code if a Lambda's `requirements.txt` hasn't changed but the source has.

**Pre-flight before deploy**: `/preflight` (linting, security scan, tests).
Blocking: ESLint errors, html-validate errors, failing pytest. After a deploy,
`node tests/demo-key-scope.mjs` (the batch denial can only be verified against
the running API) and `sh scripts/check_deploy_drift.sh`.

**Deep-link files** (`.well-known/apple-app-site-association`,
`.well-known/assetlinks.json`) have their own target, `make deeplinks-deploy`,
which REFUSES to upload while either file still carries a placeholder (Apple
Team ID, Android keystore SHA-256). They are deliberately not in `meta-deploy`
or `web-deploy-all`. See `mobile/DEEP_LINKING.md`.

### DONE one-off: demo key moved onto its own usage plan

**Status 2026-07-29: done and verified from the API, in the same session as the
`sam deploy` that cut the free tier.** Kept here as the runbook for any future
key that CloudFormation does not manage — the same unlink-then-link dance
applies. Not an admin action: `flightmap-dev` holds `apigateway:POST` and
`apigateway:DELETE`, so it ran from this machine.

Live plan ids as deployed: `SkyScoreFreeTier` = `sjtyz8` (10,000 req/month
since 2026-08-21, when batch was denied to free keys and the quota was raised
by the same factor so requests and scores became the same unit),
`SkyScoreDemoTier` = `x88go8` (5,000 req/month since 2026-09-13; 2,000 before, exhausted on 9 Sep 2026 largely by our own gates).

The free tier was cut sharply on 2026-07-29 and restored to 10,000 on
2026-08-21 (the superseded figure is deliberately not restated - this file is
read by the free-tier drift gate, which cannot tell a quoted historical number
from a live claim). The shared public demo
key (`SkyScoreDemoKeyV2`, id `1zy00lrqs5`, embedded in `score-demo/*.html`) was
linked to `ScoreFreeUsagePlan`, so between the deploy and the relink the public
"Try the API" form shared that 100 across every visitor to the page. The quota
is per *key*, not per plan — the problem was that one key is shared by the whole
internet, not that the plan pools its keys. The deploy created
`ScoreDemoUsagePlan` (2,000/month) but **could not move the key** — the key was
created out-of-band in 2026-05, so CloudFormation does not manage it.

**Unlink before linking.** API Gateway refuses to associate a key with two
usage plans that share the same API stage, and both plans here are on
`FlightMapApi`/`prod`. Doing it the other way round fails at the link step.

```bash
# 1. Get both plan ids
AWS_PROFILE=flightmap aws apigateway get-usage-plans --region eu-west-2 \
  --query "items[?name=='SkyScoreFreeTier'||name=='SkyScoreDemoTier'].[name,id]" \
  --output table

# 2 + 3 in ONE shell invocation, chained on && so nothing can land between them.
AWS_PROFILE=flightmap aws apigateway delete-usage-plan-key --region eu-west-2 \
  --usage-plan-id sjtyz8 --key-id 1zy00lrqs5 && \
AWS_PROFILE=flightmap aws apigateway create-usage-plan-key --region eu-west-2 \
  --usage-plan-id x88go8 --key-id 1zy00lrqs5 --key-type API_KEY
```

Between the two the demo key belongs to no plan and `/v1/score` will reject it
— seconds, but do not stop halfway, and do not run this while demoing to
anyone. Chain them in a single shell command rather than running them as two
separate steps, so a pause between them is impossible.

**Verify from the API, not the console** — two structural checks and one
functional one. Structure: the demo key appears under `SkyScoreDemoTier` and is
absent from `SkyScoreFreeTier`.

```bash
AWS_PROFILE=flightmap aws apigateway get-usage-plan-keys --region eu-west-2 \
  --usage-plan-id x88go8 --query 'items[].[id,name]' --output table
AWS_PROFILE=flightmap aws apigateway get-usage-plan-keys --region eu-west-2 \
  --usage-plan-id sjtyz8 --query 'items[].[id,name]' --output table
```

Function: score something with the embedded key and expect 200. **`/v1/score`
is a GET with query params**, not a POST with a JSON body — a POST returns
`403 {"message":"Missing Authentication Token"}`, which is API Gateway's
unmatched-route error and reads exactly like a rejected key. Do not diagnose a
relink from it.

```bash
curl -s -o /dev/null -w '%{http_code}\n' \
  "https://2gjfdzg20c.execute-api.eu-west-2.amazonaws.com/prod/v1/score?postcode=SW1A%201AA&persona=balanced" \
  -H "X-Api-Key: <demo key from score-demo/index.html>"
```

**Native iOS / Android binaries** (Wave 13.2+):
- Web changes propagate to native apps **only** when a Codemagic build is triggered + reviewed by Apple/Google. Plan binary releases every 2-4 weeks.
- Full pre-release runbook: `mobile/RELEASE_CHECKLIST.md` (9 steps including version bump, asset regen, smoke test, store promotion).
- Codemagic auto-publishes to TestFlight (iOS) + Play Console internal track (Android); manual promotion to public release via the respective consoles.

---

## 3. One-Time Admin Actions (require root / IAM admin)

These cannot be performed by `flightmap-dev` because they touch IAM, billing,
or backup configuration that the deploy user is intentionally locked out of.

### 3.1 — Enable DynamoDB Point-in-Time Recovery (PITR) — **DONE 2026-05-08**

**Status:** ENABLED on all three tables (`london-flight-map-favourites`,
`london-flight-map-signups`, `london-flight-map-noise-raster`) via the
Wave 12.10 deploy after `dynamodb:UpdateContinuousBackups` +
`DescribeContinuousBackups` were granted to `flightmap-dev` via inline
policy `flightmap-dev-pitr-grant`. The first attempt on 2026-05-07 rolled
back because the IAM grant hadn't landed; the May-8 attempt succeeded
once the policy was in place.

**Why:** 35-day continuous backups for the three production tables. Cost is
rounding-error money for the table sizes we run; recovery posture is
meaningfully better.

**If PITR ever needs re-enabling on a future table** (e.g. a new
DynamoDB resource added to `template.yaml`), the IAM grant covers all
`london-flight-map-*` tables via wildcard, so no further admin action is
required as long as the new table follows the naming convention.

**Verification:**
```bash
AWS_PROFILE=flightmap aws dynamodb describe-continuous-backups \
  --table-name london-flight-map-signups --region eu-west-2
```
Look for `"PointInTimeRecoveryStatus": "ENABLED"`.

### 3.2 — CloudFront Response-Headers Policy (Permissions-Policy + X-Frame-Options) — **DONE 2026-09-28**

**Applied and verified 2026-09-28** by `scripts/cloudfront_security_headers.py --apply`
then `--verify` (all three URLs ok): policy `sky-score-security-headers`
(`86cf117a-ec31-4ab6-af7d-90f825c1b0e7`) on the default behaviour AND `/badge`,
which had carried no policy at all. Live: `Permissions-Policy` as in the script,
`X-Frame-Options: DENY`. `--verify` first failed `/badge` on the CSP the score
Lambda sets on that SVG on purpose; it now requires exactly the Lambda's own
value there (read from its one holder) and still reds on a CSP header anywhere
else. `check_deploy_drift.sh` guards `permissions-policy` and reds on
SAMEORIGIN; its PENDING list is empty. The procedure below is the history.

**REWRITTEN 2026-09-08 against what is actually served.** The version below
had three problems, all of the kind this repo keeps finding: it did not say
what the distribution already had, it prescribed a `geolocation=()` that would
break a shipped feature, and it omitted the one header now doing load-bearing
work. Corrections are called out inline so the old advice is not silently
replaced.

**Measured state.** The distribution runs on the AWS **managed**
`SecurityHeadersPolicy`, id `67f7725c-6f97-4210-82d7-5512b31e9d03`, which
already serves **HSTS `max-age=31536000`, `X-Content-Type-Options: nosniff`,
`X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`
and `X-XSS-Protection: 1; mode=block`**. A managed policy **cannot be edited**,
which is the whole reason `Permissions-Policy` is absent: nobody removed it,
that policy never had it. So this is a CREATE-a-custom-policy job, not an edit.

**SCRIPTED since 2026-09-18, behind one IAM paste.**
`scripts/cloudfront_security_headers.py` carries steps 2-6 below as a config
(`--plan` prints what it would change, `--apply` creates the policy and
repoints the behaviours and waits for Deployed, `--verify` asserts the five
headers and the ABSENCE of a CSP header on `/index.html`, the badge and the
prototype - proven red against the live origin before anything was applied).
It needs the `CloudFrontResponseHeadersPolicy` statement in
`backend/iam-policy.json` pasted into the console first: `flightmap-dev` was
denied `cloudfront:CreateResponseHeadersPolicy` and `ListResponseHeadersPolicies`
on 2026-09-08 and again on 2026-09-18, and `scripts/check_aws_permissions.py`
now probes the list verb so the paste landing is visible from here.
`UpdateDistribution` was already granted. **Two behaviours get the policy, not
one**: `--verify` found the `/badge` behaviour (added 2026-09-17) carrying NO
response-headers policy at all, so the badge SVG answered on underflight.app
with no HSTS and no X-Frame-Options; the script repoints it too. The manual
steps stay below as the reference for what the config says.

**Steps (manual reference; the script does these):**

1. CloudFront console → Policies → Response headers → Create.
2. Name: `sky-score-security-headers`.
3. Tick the security headers and reproduce the five values above, so nothing
   the managed policy provided is lost in the swap. **Keep HSTS at
   `max-age=31536000` for now.** The old version of this section said to set
   `max-age=63072000; includeSubDomains; preload` in the same breath as warning
   at the bottom not to preload for six months - `includeSubDomains` binds
   every present and future subdomain immediately, so it is its own decision
   and does not belong inside an unrelated change.
4. **X-Frame-Options: `DENY`**, not SAMEORIGIN. Every page's CSP declares
   `frame-ancestors 'none'`, and that directive is **IGNORED in a `<meta>` CSP** -
   so this header is the only thing actually refusing to be framed, and
   SAMEORIGIN is weaker than what all ten pages claim. Verified safe: when this
   was written there was **not one `<iframe>` anywhere** in the repo. Since
   2026-10-06 there is one, the free street report's `#sheet`, and it is filled
   through `srcdoc`: no HTTP response, so X-Frame-Options never applies to it
   and DENY stays safe (the report made on the live site, 2026-10-09). Any
   future iframe that loads one of OUR URLs would be refused by DENY. (The
   `/badge` SVG is consumed through third-party `<img>` tags, which
   X-Frame-Options does not affect.)
5. Custom header — Permissions-Policy:

   ```
   geolocation=(self), camera=(), microphone=(), payment=(), usb=(), accelerometer=(), gyroscope=(), magnetometer=()
   ```

   **`geolocation=(self)`, NOT `geolocation=()`.** The old value here was
   written when "we use none of these" was true; the app has since shipped
   "Score where I am". It reaches GPS through `cap.Plugins.Geolocation`
   (`index.html:4631`), and while the native build does not load from
   CloudFront, **the PWA does** - and an installed PWA is precisely where a
   locate button is wanted. (Since 2026-12-07 the website's full map uses it
   too, through `navigator.geolocation` in `setupLocateMe()`: turning this
   header to `geolocation=()` would now silently break that button.)
   `interest-cohort=()` is dropped: FLoC was
   withdrawn, so it is a no-op that only dates the header.
6. Attach to the `EGSSPJKLFL33M` distribution's **default** cache behaviour
   AND the `/badge` behaviour (which has none). The default governs every
   page, which is also why **no CSP goes in this policy**; see 3.3. (This
   step said "exactly one behaviour and no extras" until 2026-09-18; the badge
   behaviour had existed since the day before.)

**Verification** - `scripts/check_deploy_drift.sh` now checks all of this at
the origin, which no amount of source review can do, since these headers exist
only in a console-edited policy:

```bash
sh scripts/check_deploy_drift.sh   # reports each header, and fails on absence
```

`permissions-policy` is listed in that script's `PENDING_HEADERS` so the pass
does not sit permanently red on outstanding console work. **Once the header is
live, remove it from that list** - the check fails in that direction too, on
purpose, so the exemption cannot rot into a permanent hole. Same shape as
`ON_THE_STAGE_CEILING` in `backend/tests/test_route_throttles.py`.

HSTS preload, if ever wanted, stays a separate decision: only after the header
has been live 6+ months and every subdomain (`api.skyscore.co.uk`, any future
`status.`) is certainly HTTPS-only.

### 3.3 — CSP Report-URI Endpoint — **THE PRESCRIBED FIX DOES NOT WORK**

**Corrected 2026-09-08.** The steps below told you to add `report-uri` to the
`<meta>` CSP on each page. **`report-uri` and `report-to` are header-only
directives and are IGNORED in a `<meta>` CSP** - the identical rule that makes
`frame-ancestors` inert there, which is the finding that led here. Following
this section would have produced no reports and no error, and looked done.

It was also stale on scale: it says "all 5 HTML pages"; there are **ten** pages
carrying CSP metas, and **seven distinct policies** among them.

**Why CSP cannot simply move to a response header.** The obvious fix - put CSP
in the 3.2 policy - would break the site. The distribution has **one** cache
behaviour, so one policy governs every path, and when a header CSP and a meta
CSP are both present browsers enforce **both**: a resource must satisfy each.
The header would therefore become a ceiling on all seven tailored policies.
Concretely, `prototype/index.html` loads Three.js 0.162.0 from
`cdn.jsdelivr.net` through an importmap (line ~883) and its own CSP allows it,
while `index.html`'s does not - so shipping index's CSP as a distribution-wide
header leaves the prototype a blank screen. Verified live, not reasoned about.

**Options, in order of honesty:**

1. **Close it as won't-fix, with this reason recorded.** Cheapest, and the
   finding is a reporting gap, not an enforcement gap - CSP is enforcing
   correctly on all ten pages today.
2. **Per-path cache behaviours**, each with its own response-headers policy
   carrying that path's CSP. This works, and it duplicates seven hand-tuned
   policies into CloudFront where they will drift from the source metas. Only
   worth it if CSP reporting becomes genuinely needed.

**Do not** add `report-uri` to a meta tag. If someone re-raises this, the
disproof is one line: the directive is not supported in `<meta>`.

**Alternative collector**, if option 2 is ever taken:
[report-uri.com](https://report-uri.com) free tier (10k reports/month), or a
small Lambda + API Gateway endpoint dumping the JSON POST to CloudWatch.

**Alternative path:** A tiny Lambda + API Gateway endpoint that accepts
the JSON POST and dumps it to CloudWatch Logs. ~30 min build, but adds
a moving piece to maintain.

### 3.4 — Billing Alarm — **NOT CREATED (measured 2026-09-08); started 2026-09-28**

2026-09-28: the browser extension cannot read AWS Billing pages (permission
denied on that domain), so ticking **Receive CloudWatch billing alerts** is
Bill's, at the console. Once ticked, the SNS topic, subscription and the
us-east-1 alarm follow `AWS_BILLING_ALARM_SETUP.md`; `flightmap-dev` can only
manage `london-flight-map-*` alarms in eu-west-2, so they are console work too.

See `AWS_BILLING_ALARM_SETUP.md` (must be created in `us-east-1`, requires
billing-data alarm permissions).

**It does not exist, and §7 of this file said it did.** Measured with
`flightmap-dev`, which has CloudWatch *read*:

```
aws cloudwatch describe-alarms --region us-east-1 --query 'length(MetricAlarms)'   -> 0
aws cloudwatch describe-alarms-for-metric --namespace AWS/Billing \
    --metric-name EstimatedCharges --region us-east-1                              -> 0 alarms
```

`AWS/Billing` metrics publish **only** to `us-east-1`, so a billing metric
alarm can live nowhere else. The alarm the runbook names,
`sky-score-billing-over-20-usd`, has never been created.

**Why it looked done.** Three alarms DO exist, created 2026-09-02 in
`eu-west-2`: `london-flight-map-api-5xx`, `london-flight-map-lambda-duration`,
`london-flight-map-lambda-errors`. A glance at the CloudWatch console shows
alarms and reads as covered. They are operational alarms and none of them
watches spend.

**One thing this could NOT rule out:** an AWS **Budget** would achieve the same
end through a different service, and `budgets:ViewBudget` is denied to
`flightmap-dev`, so this credential cannot see one. **Check the Billing console
before creating a duplicate** — "I could not look" is not "it is absent", and
that distinction is the whole of §I10. If a Budget is there, fix §7's wording
instead and say which mechanism holds.

### 3.5 — Refresh DEFRA Aircraft Noise PNG (every ~5 years)

**Why:** The aircraft-noise overlay on the consumer map is served from
`/data/aircraft-noise-london-lden.png`, a one-shot capture of DEFRA's
WMS render at the bbox covering LHR + LCY + LGW. We self-host because
DEFRA's GeoServer takes ~8-9 seconds to render this size of request.

DEFRA publishes new strategic noise maps approximately every 5 years
under the EU Environmental Noise Directive (UK still complies post-Brexit):

| Round | Data year | WMS layer suffix | Status |
|---|---|---|---|
| Round 3 | 2017 | `…round-3` | Superseded |
| Round 4 | 2022 | `…round-4` | **Current** (used today) |
| Round 5 | 2027 (expected) | `…round-5` | Future |

**Steps when Round 5 lands:**

1. Update the WMS URL in `index.html` (`DEFRA_WMS.aircraft.all.url`) and
   in `scripts/refresh_aircraft_noise.sh` (`WMS_URL` const) to point at
   the new round's endpoint.
2. Run `bash scripts/refresh_aircraft_noise.sh`. This fetches the PNG
   at the bbox/resolution that match `LONDON_AIRCRAFT_BBOX` +
   `AIRCRAFT_RASTER_PX` in `index.html`.
3. Visually inspect `data/aircraft-noise-london-lden.png` in any image
   viewer to confirm the contours haven't suddenly shifted (LHR moved,
   new airport added, etc.).
4. Deploy + invalidate (the script prints the exact commands).
5. Commit the new PNG + reference the round version in the commit message.
6. Update `METHODOLOGY.md` §11 with the new data year.
7. **Run `python scripts/check_noise_legend.py --live`** (added 2026-09-25). A new round can restyle the layer, and the site's legend is a COPY of DEFRA's ColorMap (`NOISE_SCALE_DEFRA_LDEN` in `index.html`). If it reds, copy the new ColorMap from GetStyles into that constant - never choose colours by eye. Until 2026-09-25 the legend was hand-picked and read the map 10-15 dB too loud.

### 3.6 — Token Rotation

When `EPC_BEARER_TOKEN` has touched a chat log / scrollback / unencrypted
storage:

1. Regenerate at <https://get-energy-performance-data.communities.gov.uk>
   (My account page).
2. Update local `.env`. Never paste the value into chat.
3. `sh scripts/rotate_epc_token.sh` (since 2026-09-18). It replaces "re-run
   the backend deploy in Section 2" with the same SAM deploy plus the guards
   a rotation needs: it refuses a token equal to the one the LIVE stack has
   (`sam deploy` writes its parameter overrides into the gitignored
   `backend/samconfig.toml`, so that file is the record of what was last
   deployed), refuses a dirty `backend/`, and verifies `/epc` from the origin
   on `available: true` AND `count > 0` for N1 7SX.

Do steps 1-3 back to back: the old token expires the moment the new one is
issued, so `/epc` answers `available: false` in between. That is why the
verify reads the BODY - a rejected token is a deliberate 200 with
`available: false` (`backend/lambdas/epc/app.py`), which a status check
passes. MHCLG's UI does not offer an explicit revoke; issuing a new token
silently expires the old one.

### 3.7 — Migrate CI from static keys to GitHub OIDC — **RE-SCOPED 2026-09-13: there is nothing to migrate yet**

**Status (2026-09-13, audit I18):** measured with `gh api` - the repository
holds **zero** Actions secrets, has no `production` environment, and the two
deploy workflows had **never run** (ci.yml: 293 runs). The "long-lived
credentials sitting in GitHub" this section remediated did not exist; the
workflow files referenced a secret nobody created. Both files are deleted
(one could not have deployed at all, the other would have reverted the
`Cache-Control` fix). The procedure below is kept as the design for CI
deploys IF they are ever wanted - build them on OIDC from the start, and
never add static keys to GitHub to revive the old files.

**Previous status (2026-08-04):** the outstanding security remediation from
audit finding A-0803-12. `SECURITY.md` once claimed CI already used OIDC;
it did not - but nor did it use anything else.

**Do the AWS side FIRST. Do not edit the workflows before the role exists** —
they would fail on the next `workflow_dispatch` with an opaque credentials
error. Both are manual-dispatch only, so nothing breaks on a push, but a
broken deploy path discovered mid-incident is the worst time to find out.

**Step 1 — create the OIDC identity provider** (IAM → Identity providers →
Add provider → OpenID Connect):

- Provider URL: `https://token.actions.githubusercontent.com`
- Audience: `sts.amazonaws.com`

One provider serves every repo in the account; skip if it already exists.

**Step 2 — create the role.** Name it `flightmap-github-deploy`. Trust policy,
scoped to this repo *and* the `production` environment so a fork or an
unrelated branch cannot assume it:

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": {
      "Federated": "arn:aws:iam::<AWS_ACCOUNT_ID>:oidc-provider/token.actions.githubusercontent.com"
    },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": {
        "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
        "token.actions.githubusercontent.com:sub": "repo:billkhiz-bit/london-flight-path-map:environment:production"
      }
    }
  }]
}
```

**The `sub` condition is the whole security value.** With `StringLike` and a
`*`, any branch or PR from a fork can assume the role. Use `StringEquals`
against the exact `environment:production` subject, matching the `environment:
production` already declared in both workflow files.

**Step 3 — attach permissions.** Simplest correct move is to attach the same
`FlightMapDeployPolicy` the user carries today, so the migration changes *how*
CI authenticates without changing *what* it can do. Tightening the policy is a
separate change and should not ride along with this one.

**Step 4 — write the deploy workflows** (the two that used to exist,
`deploy-frontend.yml` and `deploy-backend.yml`, were deleted on 2026-09-13
having never run; recover them from git history as a starting point, and
note the frontend one must gain the `--cache-control` flags the Makefile
targets carry, and the backend one the `EpcBearerToken` override). Add the
`permissions` block at job level and use the OIDC credential inputs:

```yaml
    permissions:
      id-token: write     # required to mint the OIDC token
      contents: read      # default is dropped once permissions is declared
    steps:
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::<AWS_ACCOUNT_ID>:role/flightmap-github-deploy
          aws-region: eu-west-2
```

Delete the `aws-access-key-id` and `aws-secret-access-key` lines. **`contents:
read` is not optional** — declaring `permissions` at all replaces the default
set, so omitting it breaks `actions/checkout`.

**Step 5 — verify before deleting anything.** Dispatch *Deploy Frontend*
manually and confirm it succeeds. Only then delete the `AWS_ACCESS_KEY_ID` /
`AWS_SECRET_ACCESS_KEY` repository secrets and deactivate the access key in
IAM.

**Rollback:** the access key stays valid until explicitly deactivated, so
reverting the two workflow files restores the previous path. This is why
Step 5 deletes the secrets last rather than first.

**Verification the migration actually landed:**

```bash
grep -rn "AWS_SECRET_ACCESS_KEY\|role-to-assume" .github/workflows/
```

Expected afterwards: `role-to-assume` in both files, `AWS_SECRET_ACCESS_KEY`
in neither. `SECURITY.md`'s CI bullet must be updated in the same commit —
that bullet describing a state that did not exist is what the finding was.

---

### 3.8 - Close the deploy user's privilege-escalation path - **OPEN, raised 2026-09-07**

> **THE POLICY FILE CARRIES A PLACEHOLDER - NEVER PASTE IT RAW (found 2026-09-28).**
> `backend/iam-policy.json` writes `REPLACE_WITH_YOUR_AWS_ACCOUNT_ID` in nine
> statements' resources. Pasted as-is, CloudFormation, Lambda, DynamoDB and logs
> would all be scoped to an account that does not exist - **every deploy
> denied**, the 3 Sep outage again. Found by diffing the LIVE policy against the
> file statement by statement before the 28 Sep paste. Paste a copy with
> the account ID substituted (`aws sts get-caller-identity --query Account --output text`), and diff it against the live version first: on
> 28 Sep the diff was "removes nothing, adds exactly 10 actions, no existing
> statement's scope changes". The first console save that day stored an
> UNCHANGED version 12 (the paste had not reached the editor) - re-read the
> saved JSON, never trust "saved". Result: probe **23 granted, 0 denied**, and a
> real `sam deploy` reached "No changes to deploy". This paste did NOT close the
> escalation below; it only added the I17 and headers verbs.

**Found by the 2026-09-07 audit (C3), verified by reading the live policy.
NOT applied, deliberately - see "why this is not already done" below.**

`FlightMapDeployPolicy` statement `IAMRolesForLambda` grants:

```
iam:CreateRole, iam:PassRole, iam:AttachRolePolicy, iam:PutRolePolicy, ...
Resource:  arn:aws:iam::<AWS_ACCOUNT_ID>:role/london-flight-map-*
Condition: NONE
```

The resource constrains the **role**, not the **policy being attached**, and
there is no permissions boundary. So a holder of these credentials can:

1. `iam:AttachRolePolicy --policy-arn arn:aws:iam::aws:policy/AdministratorAccess`
   onto `london-flight-map-ScoreFunctionRole-*` (or `iam:PutRolePolicy` an
   inline `Action: "*"`), then
2. `lambda:UpdateFunctionCode` on that function - already granted - and invoke
   it via `/badge`.

That turns "can deploy this stack" into "owns the account": S3 outside the
project prefix, IAM users, billing, CloudTrail. **The same credential is in
`.env` on this laptop** - and NOT in GitHub Actions secrets, whatever this
said until 2026-09-13: the repository holds zero secrets (measured, audit
I18). The escalation is one laptop-credential leak away. §3.7 records why
there is no GitHub half to remove.

**The escalation was NOT exercised.** It is a path read off the policy document
and confirmed to be the live policy by a prefix-scope probe (`iam:GetRole`
succeeds inside `london-flight-map-*` and is denied outside it).

**Related, same policy, same audit (I2):** `apigateway:GET` is granted on
`arn:aws:apigateway:eu-west-2::*` with no condition, which covers
`GET /apikeys?includeValues=true` - so the deploy credential can read every
customer API key in plaintext. Confirmed by listing key metadata; values were
deliberately not requested.

#### Probed from the CLI on 2026-09-13 - step 1 cannot be done from here

`cloudformation get-template --template-stage Processed` (which would list the
post-transform `ManagedPolicyArns` per role), `iam list-attached-role-policies`
and `iam list-role-policies` are all **AccessDenied** to `flightmap-dev`.
`iam get-role` succeeds and confirms `PermissionsBoundary: null` on every one
of the 8 roles. Do not retry those three; they are recorded here so the next
session starts at the console.

#### Why this is not already done

Because it cannot be tested from here, and the untested version of this change
is what caused the 2026-09-03 outage.

- **The obvious fix breaks the deploy.** A blanket `Deny` on
  `arn:aws:apigateway:eu-west-2::/apikeys*` looks free, but `template.yaml:606`
  declares an `AWS::ApiGateway::ApiKey` and CloudFormation reads it back during
  every deploy. Denying the collection alone may still break drift detection.
- **The correct fix cannot be authored blind.** Restricting
  `iam:AttachRolePolicy` needs a `Condition` on `iam:PolicyARN` naming the
  managed policies SAM actually attaches - and `iam:ListAttachedRolePolicies`
  is **denied** to this user, so the list cannot be read from here. Guessing it
  produces a policy that passes review and fails the next deploy.
- **`iam:PutRolePolicy` cannot be closed by an ARN condition at all** (inline
  policies have no ARN). Closing that half needs a **permissions boundary** on
  every role SAM creates, which is a `Globals: Function: PermissionsBoundary`
  change plus a boundary policy - a real deploy, not a paste.

#### The procedure, when it is done

1. In the console, read `london-flight-map-ScoreFunctionRole-*` and record the
   **exact** managed-policy ARNs attached. That list is the allow-list.
2. Add a `Condition` to `IAMRolesForLambda` restricting `iam:PolicyARN` to
   those ARNs. Budget: the policy is **5,140 non-whitespace characters against
   a 6,144 limit**, so there is room, but not much.
3. Create a permissions boundary policy and require it via
   `iam:PermissionsBoundary` on `CreateRole`, plus `Globals` in the template.
4. **Verify in this order, and do not skip the third:**
   ```
   python scripts/check_aws_permissions.py     # expect 18 granted, 0 denied
   cd backend && sam build && sam deploy        # a REAL deploy, no-op is fine
   sh scripts/check_deploy_drift.sh             # 133 surfaces
   ```
   A permissions probe passing is not evidence that a deploy still works: the
   probe exercises 18 safely-probeable actions and says nothing about the other
   92, which is exactly the gap the 2026-09-03 outage lived in.

### 3.9 - Turn on verification-first signup (`SignupVerify=on`) - **BUILT 2026-09-15, OFF until this runbook is done**

> **STATUS 2026-11-21: steps 1 to 4 DONE; the flip is branch `signup-verify-on`, waiting on Bill's OK of the
> privacy wording, then step 5.** Re-probed 21 Nov (`check_aws_permissions.py`, "I17 readiness"): sandbox exit DONE
> (`ProductionAccessEnabled=True`, granted 10 Nov), identity `skyscore.co.uk` VERIFIED, DKIM SUCCESS; DMARC live 10 Nov.
> **The 5 Oct residual (audit M-3) is BUILT on that branch**: `mailbox_key()` counts `name+tag@` as `name@` for every
> domain and drops dots only for gmail.com / googlemail.com (one inbox there, two people anywhere else); a day ceiling,
> `SEND_CEILING_PER_DAY` (200, env-settable), counts only emails really sent, so one script hammering a capped address
> cannot use up the day. Over the ceiling the reply is a 503 that says so ("We have sent as many confirmation emails as
> we can today. Please try again tomorrow."), logged `[SIGNUP_SEND_CEILING]` and as `[5XX]`, so the 5xx alarm sees an
> attack. It is the SAME reply for every address: a capped inbox reads the day's row (never adds to it) and gets the
> 503 too once the day is full, or a 201 beside a 503 would say which addresses had been asked for three times today.
> `SendCapTests`, `MailboxKeyTests`, `SendCeilingTests` in `backend/tests/test_signup_verify.py`; master's code fails 9 of
> them and each of 10 mutants (tags kept, Gmail dots kept, dots dropped everywhere, googlemail apart, the capped inbox
> skipping the day read, the day counted first, off by one, failing closed, a silent 201, the raw address) reds at least
> one. The branch replaces `i17-flip-verification-on` (310 commits behind; its 4 files re-applied, plus the
> `changes.html` notice step 4 asks for, which it lacked, and the score-update paragraph's mention of the hashed count).
> **The deletion wording is Bill's pick A (21 Nov)**: a pending request "stops working after 24 hours and is deleted
> automatically within a few days" (at once on Confirm), never "deleted after 24 hours" or "at most 24 hours". The link's
> 24 h is enforced in code; the row goes by TTL, which AWS says is "typically within a few days" of expiry, sometimes past
> 48 h. `test_no_page_promises_deletion_at_24_hours` refuses the old phrases on privacy, /changes and SUBPROCESSORS.
> **On the deploy day**: move privacy.html's "Last updated" and the `/changes` notice's date to that day together
> (`tests/test_demo_booking_link.py` holds them equal), then step 5 through a REVIEWED changeset (CLAUDE.md), never the
> blind `sam deploy` written below. Close draft PR #15 with a pointer to the new branch.

**What it closes:** audit I17. With the flag off, `POST /v1/signup` writes any
address unverified: a stranger can subscribe your address as a consented
subscriber, take the row that makes your own later API signup answer 409,
and learn from the three distinct replies whether an address holds a key.
With it on, the POST writes only a pending row (`london-flight-map-signup-
pending`, random token, 24 h) and sends ONE email; every address gets the
same 201; the signup itself runs only when the link is clicked
(`GET /v1/signup/confirm?token=`), and the confirm page is the only place the
true state is shown - to someone who has just proven control of the address.
`backend/tests/test_signup_verify.py` holds all of it.

**Why it is a runbook and not a deploy:** with the flag on and the SES
identity unverified, every signup 503s at the send. So the code, the table,
the route and the throttle are deployed with the flag OFF (a no-op deploy),
and the flip is the LAST step below.

**TWO CODE CHANGES MUST LAND BEFORE STEP 5, found by the 2026-09-25 audit.**
Neither is live while the flag is off; both would be the moment it flips.
**BOTH LANDED ON MASTER 2026-09-28, with the flag still off** (plus the
postcode point below): the GET renders a Confirm button and only its POST
consumes the token (`SignupConfirmPost` + its own 2/5 throttle); sends are
capped at `SEND_CAP_PER_DAY = 3` per address per UTC day by a hashed counter
row in the pending table, failing open, identical 201 either way; only a UK
postcode SHAPE reaches the email body. `ScannerSafeConfirmTests`,
`SendCapTests`, `EmailPostcodeTests` in `backend/tests/test_signup_verify.py`,
the first proven red on the old GET-consumes behaviour. **Branch
`i17-flip-verification-on` predates this and must be rebased onto master
before it is merged.** **One residual, from the 2026-10-05 audit (M-3):** the
cap counts an exact address string, so `name+1@`, `name+2@` and dotted
Gmail variants each get their own three sends, and there is no overall daily
ceiling (the route throttle allows ~86k sends a day). Before the flip, add a
global daily counter beside the per-address one and normalise sub-addresses
for the count. The detail below is kept as the reasoning.

- **The confirm link must not consume its token on a GET.** `handle_confirm`
  deletes the pending row, mints the key and shows it once, all on the GET.
  Corporate mail gateways (Outlook Safe Links, Mimecast, Proofpoint) GET every
  link in an inbound email before a person opens it - so the SCANNER receives
  the only copy of the key, the real user gets 410, and a retry answers 409
  "already signed up" against a key nobody holds. B2B signups are the audience
  most likely to sit behind one. Fix: the GET renders a page with a button that
  POSTs the token; only the POST consumes it. Needs a `POST` on the confirm
  route in `template.yaml`.
- **A per-address resend cap.** `start_verification` sends one SES email per
  POST, limited only by the route throttle (1 RPS, burst 5): about 86k emails a
  day aimed at any one address, which is the SES sender reputation on the line.
  Cap sends per address in the pending table (e.g. 3 per 24 h, same identical
  201 either way so the cap leaks nothing).
- Smaller, same pass: validate `postcode` against a postcode shape before it
  goes into the email body (it is truncated and uppercased, not validated, so
  a domain-like string can be auto-linked by a mail client).

**STATUS 2026-09-28: step 1 DONE except SPF/DMARC; step 3 DONE; step 2 NOT YET.
**UPDATE 2026-11-10: DMARC LIVE** (`v=DMARC1; p=none; rua=` Cloudflare's report address; seen on Cloudflare's and
Google's resolvers). Keep `p=none` while Bill's own mail leaves as skyscore.co.uk through Gmail's "Send mail as"
(signed gmail.com, so not aligned). **Step 2 DONE 2026-11-10:** Bill submitted the request in the console (the form now has no use-case box: mail type
Transactional, website, language, terms); GRANTED within minutes, case 179433521300094, 50,000 a day at 14 a second.
Nothing sends while `SignupVerify` is off. BEFORE the flip (step 5) the 3.9 residual matters more now that SES can
send 50,000 a day: a global daily send ceiling and sub-address normalisation for the per-address cap.**
Identity `skyscore.co.uk` created in eu-west-2, Easy DKIM RSA-2048; the three
DKIM CNAMEs were published in Cloudflare (DNS only) and the identity reads
**verified, DKIM SUCCESS** the same hour. The DMARC record is Bill's: the
auto-mode classifier refuses DNS changes from Claude's session.

> **THE SPF MERGE IS NOT NEEDED (corrected 2026-10-07).** This runbook told
> you to add `include:amazonses.com` to the root SPF. With SES's DEFAULT
> MAIL FROM (a subdomain of `amazonses.com`), receivers check SPF against
> THAT domain, never ours - AWS: "in SES, SPF is implicitly set up for
> you". Our record only matters with a CUSTOM MAIL FROM domain, and
> `get-email-identity` shows none is configured (`MailFromAttributes` holds
> no `MailFromDomain`). DMARC passes through aligned DKIM (Easy DKIM,
> `d=skyscore.co.uk`). Leave `v=spf1 include:_spf.mx.cloudflare.net ~all`
> alone. If a custom MAIL FROM is ever set up, it needs its OWN SPF and MX
> on that subdomain, not an edit to this record.
The IAM paste of step 3 landed (23 granted, 0 denied). Step 2 (sandbox exit)
is the next action. **The TTL landed on master 2026-09-29**, not on the branch as
step 3 below says: with the flag off nothing writes to the table, so deploying it
alone proves the two verbs on a deploy that changes no behaviour, instead of
first meeting them inside the flip.

1. **SES identity (console, eu-west-2).** SES -> Identities -> Create ->
   Domain `skyscore.co.uk`, Easy DKIM. Publish the three DKIM CNAMEs SES
   prints at Cloudflare (DNS only), and a DMARC TXT if none exists
   (`v=DMARC1; p=none; rua=mailto:support@skyscore.co.uk`). No SPF edit:
   see the 2026-10-07 correction above.
   Wait for "Verified". **Since 2026-09-17 `python scripts/check_aws_permissions.py`
   prints an "I17 readiness" block** - identity created / verified / DKIM
   status, and the DKIM CNAMEs to publish if they are still pending - once
   step 3's paste has landed (it grants three SES READS for exactly this).
2. **Sandbox exit (console -> Support case, "SES sending limits").** In the
   sandbox SES delivers only to verified addresses; a confirm email to a
   prospect bounces. State: transactional confirmation emails, one per
   signup, no marketing, no lists. Usually 1-2 days. The same readiness
   block prints `sandbox exit DONE` when `ProductionAccessEnabled` is true.
3. **Paste the whole of `backend/iam-policy.json` in the console** (a partial
   paste is what caused the 3 Sep outage). **The file already carries what
   this step needs (2026-09-17)**: `dynamodb:UpdateTimeToLive` and
   `dynamodb:DescribeTimeToLive` in the DynamoDB statement, and a
   `SESReadOnlyForI17Readiness` statement (GetAccount, ListEmailIdentities,
   GetEmailIdentity - reads, nothing that sends or creates). Until the paste,
   `check_aws_permissions.py` reports four DENIED (UpdateTimeToLive is a write, so it stays unprobed) and preflight's
   `aws perms == iam-policy.json` stage deviates - that is the signal, not a
   fault. THEN put `TimeToLiveSpecification: {AttributeName: expiresAt,
   Enabled: true}` on `SignupPendingTable` in the template (on the branch),
   which turns `VerifyPagesAndTemplateTests` green. Until then expiry is
   enforced in code and dead rows just sit there.
4. **The pages, in the SAME deploy as the flip** (they describe the new
   behaviour, so they are false a minute early and a minute late). **PREPARED
   2026-09-17 on branch `i17-flip-verification-on`** (`gh pr view
   i17-flip-verification-on`), which carries the page edits below, the
   `SUBPROCESSORS.md` row, AND the template default `SignupVerify: 'on'` -
   so **merging that branch IS the flip**, and a fresh stack matches its
   pages. `VerifyPagesAndTemplateTests` in `backend/tests/test_signup_verify.py`
   holds the three together in both directions and is **RED on the branch
   until step 3's TTL is in the template** - the page says an unconfirmed
   request is deleted, and without the TTL it is not - so the branch cannot
   be merged early by accident. Do steps 1-3, add the TTL line, and it goes
   green. Do not retype the wording: the gate holds the exact sentences.
   - `privacy.html` s2a, the score-update paragraph: "which you give by
     submitting the form" -> "which you give by clicking the confirmation
     link we email you; an address that is not confirmed within 24 hours is
     deleted and never joins the list"; and "We collect the address and the
     postcode you searched, and nothing else" -> add "plus, for those 24
     hours, a random token that identifies the request". The API-key
     paragraph's LAWFUL BASIS needs no change (Art 6(1)(b) already covers
     issuing the key by email) - but its list of WHERE the address is stored
     gains the pending table for those 24 hours, and the key is now shown
     once on the page the emailed link opens, so the branch adds one clause
     there too. Bill's call whether to keep it; the gate does not assert it.
   - `SUBPROCESSORS.md` row 1: change "(SES) - NOT YET SENDING" to the live
     wording; the row already names it. The gate asserts this both ways.
   - `changes.html` "Policy notices": add the dated line for this change -
     privacy.html s10 promises it there since 2026-09-17 (it used to promise
     an in-app notice nothing implemented). Same deploy, same reason.
   - `privacy.html` s8 (cookies): NO change - the link carries its token in
     the URL and the confirm page sets nothing.
   - `score-demo/index.html` already renders the `pending` reply ("Check
     your email"); the postcode panel prints `data.message` verbatim. So does
     the consumer notify form on `index.html`, which since 2026-09-17 also
     counts a pending 201 as `notify-pending`, not `notify-subscribed`.
5. **Flip:** merge the branch (`gh pr merge i17-flip-verification-on
   --rebase`; master requires linear history), then
   `sam deploy --parameter-overrides EpcBearerToken=... SignupVerify=on`.
   PASS IT EVEN THOUGH THE DEFAULT IS `on`: SAM keeps a live stack's
   parameter values (`UsePreviousValue` for every parameter not overridden),
   so a changed default never reaches an existing stack; the live value was
   `off` and this line once said no override was needed (corrected
   2026-11-22; the 21 Nov flip passed it). Then `make web-deploy` for `privacy.html`, then
   `sh scripts/check_deploy_drift.sh`. Verify with a real signup to an
   address you own: 201 `pending`, the email arrives with DKIM pass (check
   the headers), the link shows the key once, a second click is a 410.
6. DONE 2026-11-22, and NOT optional: the links go through the site's own domain. The first news confirmation
   (to Hotmail) linked to the raw execute-api host; SES said delivered and it looked lost, but it was in Junk (found
   later: the folder sorted by sender). A token link to a bare AWS host is still the shape phishing takes, and SPF now
   aligns through SES's custom MAIL FROM `mail.skyscore.co.uk` (Cloudflare MX + TXT, verified 2026-11-22). CloudFront's `/v1/signup/*` behaviour (published 2026-11-22: the `/badge` APIGW origin, CachingDisabled,
   AllViewerExceptHostHeader, the site's response headers, no viewer function) serves the confirm and unsubscribe
   pages at `https://underflight.app/v1/signup/...`; the template's `ConfirmUrlBase` (default the site) sets
   `CONFIRM_URL_BASE`. Pass `ConfirmUrlBase=https://underflight.app` with the other two flags; rollback is
   `ConfirmUrlBase=` (empty: the request's own host). `backend/tests/test_confirm_link_host.py` holds it.

**Rollback** is `SignupVerify=off` on the next deploy AND `git revert` of the
merge, in the same window: the override alone leaves a live privacy page
describing consent by a link nobody is sent.

### 3.10 - News by email (`UpdatesList=on`) - **LIVE 2026-11-22 (`82c23557`); news v2 the same night**

**What it is (Bill, 2026-11-22; mock-up claude.ai/artifact/XFr75aGp5ziqBEeFFNCCmu v6, colour A):** a strip straight after
the front page's hero: "News by email. New cities and new data. At most one email a month.", an email box and a dark
"Sign me up". NEWS ONLY since v2 (Bill: the postcode box, after a search, was "confusing"): after pressing, the strip
says "Check your inbox" with the address masked and "Send it again" to the Lambda's three a day. It grew out of the area
updates card built 2026-11-10 (branch `area-updates-list`). It joins through `POST /v1/signup` with `source: 'updates'`
and the address alone (the Lambda drops any postcode for this source, and refuses the source unless `UPDATES_LIST` AND
`SIGNUP_VERIFY` are on), lives in its own table `london-flight-map-mail` (`updates#`, `unsub#`, `suppress#` items; the
signups table's one-row-per-email rules are not touched), stores the words agreed to (`consent_wording()`:
`NEWS_CONSENT_VERSION` `news-v2`, `NEWS_PROMISE`; a news-v1 member keeps any postcode it ticked). The confirmation email is
Bill's S2 design beside the plain text, with `Reply-To: support@`; one click confirms (the page posts itself, one hashed
script; API keys keep their button), and
every email's unsubscribe link is `GET/POST /v1/signup/unsubscribe?token=` (the GET shows a button; the POST, or a mail
client's RFC 8058 one-click, removes the member and EVERY unsubscribe token of the address, and adds the address to the
do-not-email list). The do-not-email list holds the address AND, when it differs, the INBOX it reaches (`mailbox_key()`:
`name+tag@` reaches `name@`, Gmail ignores dots; audit I-2, 2026-11-27), and is read by both before EVERY send, the
confirmation email included: a listed address gets the same 201 and no email (privacy s2a promises we never write to it
again), and an unreadable list answers 503 rather than risk it. ANY unsubscribe link from an email we sent stops all mail
to its address, even one older than a re-join (on purpose: the press wins). The news sender's `sent#<issue>#<hash>` rows
name no address (a sha256 of it) and expire a week after the issue's month (MailTable's TTL on `expiresAt`; audit I-3).
`backend/tests/test_signup_updates.py`, `tests/news-signup.mjs`, `tests/test_news_flags.py`.

**The way back off the do-not-email list (Bill's pick A, 2026-11-24; privacy s2a `#news-way-back`):** since audit I-1 a
listed address gets no confirmation for ANY sign-up (news, score updates, an API key), and the form still answers it as any
other, so the only way back is a request to support@. The code review of 2026-11-24 found nothing said so. By hand, on a
request, never on our own initiative:

1. **Check that it came from that address.** In Gmail, "Show original" must show SPF or DKIM `PASS` for the address's own
   domain (a From line alone can be typed by anyone). If it does not, answer the SENDER, never the listed address, that
   the request must come from the address itself. Nothing else is done.
2. **Look the entry up, then take it off**, in ONE shell (the key is the address in lower case, as the Lambda stores it).
   Since 2026-11-27 an address can have TWO entries: itself, and its inbox when that differs (`name+tag@` -> `name@`;
   at gmail.com and googlemail.com also without dots, as `gmail.com`). Look up and delete each that exists:
   ```sh
   export MSYS_NO_PATHCONV=1
   for E in 'someone+tag@example.com' 'someone@example.com'; do
     K="{\"pk\":{\"S\":\"suppress#$E\"}}"
     AWS_PROFILE=flightmap aws dynamodb get-item --region eu-west-2 --table-name london-flight-map-mail --key "$K"
     AWS_PROFILE=flightmap aws dynamodb delete-item --region eu-west-2 --table-name london-flight-map-mail --key "$K" \
       --condition-expression 'attribute_exists(pk)'
   done
   ```
   An empty `get-item` means that form is not listed (its delete then fails its condition, which is fine). If neither is
   listed, say so in the reply. Taking off the inbox entry lets every alias of that inbox sign up again: do it only when
   the request comes from the inbox itself.
3. **Reply** in the same thread that it is done and they can sign up again as before. Lifting the entry subscribes no
   one: the person still confirms from their own inbox. The address stays out of the repo (it is public) and out of
   every log we write.

**Gates, all met 2026-11-22:** section 3.9 LIVE (DMARC, SES production access, `SignupVerify=on`, the daily ceiling and
sub-address normalisation, 21 Nov); the ICO fee PAID (ZC299394); Bill's approval of privacy.html s2a's "News by email"
paragraph (given 22 Nov in the session, from his P11 answers: at most monthly, confirm first).

1. ONE change, held together by `tests/test_news_flags.py`: the strip in `home/index.html` (not `hidden`), the template's
   `UpdatesList` default `on`, privacy.html s2a's "News by email" paragraph (`id="news"`) with a dated `/changes` line,
   and SUBPROCESSORS.md's SES row (sending).
2. Preflight, then the SAM changeset, PASSING THE FLAGS: `--parameter-overrides EpcBearerToken=... SignupVerify=on
   UpdatesList=on`. SAM keeps a live stack's parameter values (`UsePreviousValue`), so a template default never reaches
   an existing stack. Read the changeset: the new `MailTable`, the two unsubscribe routes with their 2/5 throttles, the
   sign-up function's environment and policy, and the API's usual `Body` change; nothing else.
3. ORDER MATTERS: the backend goes FIRST. The Lambda live before this change reads an unknown source as `'api'` and
   would start an API-key sign-up for anyone pressing "Sign me up". Then `web-deploy` (js, privacy, changes) and
   `home-deploy` (the strip), then the drift check.
4. Verify from the origin: `GET /v1/signup/unsubscribe?token=<43 made-up characters>` answers the button page;
   the live front page draws the strip; the live Lambda shows `UPDATES_LIST=on` and `CONFIRM_URL_BASE`; a GET of
   `https://underflight.app/v1/signup/confirm?token=<made-up>` answers 410 (since v2 the news confirm page carries
   `script-src 'sha256-...'` in its CSP; an API key's does not). (Until v2 a bad postcode answered 400; news now drops
   any postcode and answers 201.) Then end to end with addresses Bill owns, Gmail AND Hotmail: the strip, the
   confirmation email ("Confirm your Underflight news", S2 design), one click to "You're signed up", the `updates#` item,
   and later the unsubscribe link from a test email. A Hotmail copy in Junk is expected for a new domain: check there.

**Rollback:** deploy with `UpdatesList=off` (the POST answers 403 "News by email is not open yet."; a link pressed after
says the list is closed and saves nothing) AND put `hidden` on the strip with the privacy paragraph's removal, as one
change (`tests/test_news_flags.py` refuses half of it). Members already confirmed stay in the table until removed.

The sender is s3.11 (built 2026-11-23).

### 3.11 - Sending a News by email issue (`NewsFunction`, built 2026-11-23; Bill presses Send)

The monthly issue goes out from `NewsFunction` (`backend/lambdas/news/app.py`), which has NO route: Bill runs it from
the AWS console, Lambda > the `london-flight-map-NewsFunction-...` function > Test. The fixed subject
"Underflight news: <Month YYYY>", links tagged `utm_source=news&utm_medium=email&utm_campaign=<YYYY-MM>` (totals only),
no images, nothing remote (Bill's picks, mock-up claude.ai/artifact/LDJ4ZV7JW5vjSDFwDvDnFn). Layout D since 2026-12-01
(Bill's pick of Stitch's layout, rebuilt: claude.ai/artifact/1aEuysedu7h6tJ7CNQPyyU): a dark masthead with the month,
"In this issue" on blue-grey, then a card per change on alternating grounds, each with its fact in large type and a
full-width button. It replaced layout A, the letter.

1. **Write the issue:** `backend/lambdas/news/issues/<YYYY-MM>.json` with `"approved": false`: id, subject, heading,
   intro, and items (title, body, a `https://underflight.app/...` page without a query, a link label, and for layout D a
   `topic` of a word or two, a `fact` and a `factNote`). The fact and its note are set apart in large type, so
   `load_issue()` refuses either unless it is the item's own words (its title or sentence, case aside). New cities and new
   data only (the strip's promise); a month with nothing new sends nothing. `tests/test_public_wording.py` reads it like a
   page. Commit, preflight, deploy the backend (reviewed changeset): the issue ships inside the function.
2. **Preview:** Test event `{"issue": "YYYY-MM", "mode": "preview", "to": "<your address>"}`. One copy, "[Preview]" in
   the subject, a dummy unsubscribe link; the list is never read. Check it in Gmail AND Outlook (Junk too). The first
   one (2026-12-01) found the role lacked `ses:SendRawEmail` (the sender passes its own MIME); nothing was sent, and
   `test_a_raw_send_has_the_raw_right` now holds the right to the call. The console's JSON editor auto-closes braces:
   read the event back before pressing Test.
3. **Approve:** set `"approved": true` in the file; commit, preflight, deploy again.
4. **Send:** Test event `{"issue": "YYYY-MM", "mode": "send", "confirm": "send YYYY-MM"}`, in that calendar month only.
   It answers with counts: `sent`, `already` (had it), `do_not_email`, `no_token` (never sent: no working unsubscribe
   link), `failed`, and `stopped_early` (it keeps 5 s of its 28 in hand on a long list). If any failed or it stopped early,
   run the same event again: each member's copy is CLAIMED (`sent#<YYYY-MM>#<hash>`, a conditional write) before it is
   sent, so nothing goes twice, and a failed send gives its claim back for the next run (audit M-2, 2026-11-27).
5. **On the website (optional; Bill's pick A, 2026-12-17, claude.ai/artifact/Ab4J1FzVXDFdcLY8595JuH):** add
   `"web": "unlisted"` to the issue file, then `python scripts/build_news_pages.py --write` and `make news-deploy`. The
   page is `https://underflight.app/news/<YYYY-MM>/`, drawn from the SAME file (through `load_issue()`, in layout D,
   without the unsubscribe line or the campaign tags). Unlisted means it asks search engines not to index it, is left
   out of the sitemap and is linked from nowhere: a link to hand out, never a secret (the site has no log-in). To make
   it public, set `"web": "public"`, run `build_news_pages.py --write` and `build_area_pages.py --write` (the sitemap
   and `/news/`, which exists only while an issue is public), preflight, then `news-deploy` and `meta-deploy`, and add
   the page to README's table of pages (left out while unlisted: a listing there would undo the unlisting). A
   reworded issue needs BOTH its page (`--write`, `news-deploy`) and the function (step 1's changeset): preflight's
   "News pages == their issue files" reds until the page is rebuilt.

Each email: confirmed members only (`updates#` with a consent), the do-not-email list read before every send, the
member's own unsubscribe link and RFC 8058 `List-Unsubscribe` / `List-Unsubscribe-Post` headers (the signup Lambda's
`/v1/signup/unsubscribe` POST), From `SignupSenderAddress`, Reply-To support@. Held by `backend/tests/test_news_sender.py`
(10 mutants red, 2026-11-23). OPEN, Bill's call: a company line (this note's earlier spec said the email names "Cubitt33
Ltd, Underflight"; UK trading-disclosure rules generally expect a company's name and number on its business email).

## 4. Disaster Recovery

| Scenario | RTO | RPO | Procedure |
|---|---|---|---|
| Lambda code breaks | <5 min | 0 | `git revert` last commit, re-deploy backend |
| Frontend regression | <2 min | 0 | `git checkout HEAD~1 index.html`, S3 cp + invalidate |
| DDB row corruption | <30 min | <5 min | PITR restore to point-in-time (after Section 3.1 enabled) |
| Stack drift / accidental delete | <1 hour | 0 | `sam deploy` from current `master` re-creates everything **except the DynamoDB tables, which are now `Retain`** — see below |
| Failed update wedges the stack | see note | 0 | **Mitigated 2026-07-26.** `flightmap-dev` has no `dynamodb:DeleteTable` and no `cloudformation:ContinueUpdateRollback`, so a rollback needing to delete a table would be denied and strand the stack in `UPDATE_ROLLBACK_FAILED` with no self-recovery. All four tables now carry `DeletionPolicy: Retain` + `UpdateReplacePolicy: Retain`, so CFN never attempts the delete |
| AWS region outage | manual | unknown | No multi-region failover; eu-west-2 is single point |
| Secret leaked | <30 min | n/a | Rotate per **Section 3.6 (Token Rotation)**. Note the deploy user cannot read CloudWatch or CloudTrail, so misuse auditing must be done from the console |

**The four DynamoDB tables and how recoverable each is:**

| Table | Contents | Recoverable? |
|---|---|---|
| `london-flight-map-signups` | Customer signup audit log + API keyIds | **PITR/backup only** — irreplaceable, these are real customers |
| `london-flight-map-favourites` | User-saved properties, keyed to device tokens | **PITR/backup only** — device tokens cannot be reissued |
| `london-flight-map-noise-raster` | 423,481 DEFRA Lden samples | Rebuildable from the source GeoTIFF, ~6 hours |
| `london-flight-map-postcodes` | ~2.7M ONS NSPL rows | Rebuildable from `data/nspl.csv`. **MEASURED 58 minutes** for 2,704,825 rows on the `BatchWriteItem` path (the August 2026 roll, 2026-09-09). `dynamodb:BatchWriteItem` **IS granted** - re-probed 2026-09-11, `check_aws_permissions.py` reports 18 granted / 0 denied. ~~5.80 h on the per-item path~~ was the February 2026 figure and the fallback is no longer taken. This row claimed the grant was "not yet applied" and that "a ~6 h run means the grant never landed" until 2026-09-11, four days after a 58-minute run had disproved it - which would have had anyone planning the November roll budget six hours and a blocked prerequisite for an hour-long job with neither. **A permission is a timestamp, not a property: re-probe rather than reading this sentence.** |

All four are `Retain`, so a stack-level failure will not destroy them. That
protects the two irreplaceable tables and saves ~13 hours of reload on the
other two.

---

## 5. Monitoring & Alarming

**What's instrumented today:**
- CloudWatch Logs on every Lambda (default retention).
- `[SIGNUP_ORPHAN_KEY]` structured log prefix on signup race rollback.
  Recommended metric filter:
  ```
  filter @message like /\[SIGNUP_ORPHAN_KEY\]/
  ```
  Alarm: `> 0` over 1 hour.
- `[5XX] <status> <error>` on every response a Lambda RETURNS with a 5xx
  (2026-10-27; `backend/tests/test_5xx_logged.py` holds all ten builders to
  it). Why: in October 1.1% of API requests (1,229 of 113,067) answered 5xx
  while the Lambdas recorded one error, because handlers catch their failures
  and return the 5xx themselves (epc's 502/504 for an upstream failure), and
  API Gateway cannot say which route. Which Lambda, and why:
  ```
  filter @message like /\[5XX\]/
  | parse @message /\[5XX\] (?<status>\d+) (?<why>.*)/
  | stats count(*) by @log, status, why
  ```
  FIRST READ (2026-11-03, 27 hours from 2 Nov 15:53): 146 of the 8,353 API calls answered 5xx (1.75%); 134 were
  `epc` `502 EPC upstream error (400)`, MHCLG refusing a US ZIP or a bare district ("94301", "TW9"),
  mostly from OUR OWN preflight (tests/bayarea-map.mjs types a ZIP on London's map; the harness sends
  unstubbed API calls live): bursts of six within two seconds, threes 14 s apart. Fixed on `map-fixes`
  (the Lambda answers 400 for a non-postcode; the map asks only with a full one). Read it again a
  week after that deploy: what remains is the real rate.
  SECOND READ (2026-11-07, 4 Nov 00:00 to 7 Nov 16:00 UTC): 58 of 16,271 calls answered 5xx (0.36%). The
  EPC fix held (2 left). 17 are `[5XX]` lines (sold_prices 15 x `503 Sold-prices upstream temporarily
  unavailable`, 13 of them on 6 Nov: Land Registry; epc 2), and the other **41 are Lambda THROTTLES**
  (`AWS/Lambda Throttles`: score 5, sold_prices 11, epc 9, nhs 10, transport 6): 17 + 41 = 58 exactly. A
  throttled invocation never runs, so it writes no `[5XX]` line. Account-wide `ConcurrentExecutions` peaks
  at exactly **10** (26 five-minute windows) and never above: the account's concurrency LIMIT is 10, AWS's
  default for new accounts, so a burst of 11 overlapping calls throttles. Fix (console, Bill: `flightmap-dev`
  is denied `lambda:GetAccountSettings` and `servicequotas:*`): Service Quotas > AWS Lambda > Concurrent
  executions (eu-west-2) > request 1000 (free). This also answers audit I3's open half: the reserve for
  `/v1/score` can be sized once the limit is raised. **RAISED by 11 Nov** (audit M-12, 2026-11-12): CloudWatch shows
  `ConcurrentExecutions` peaking at 13 on 11 Nov with no throttles, so the limit is above 10; its value still cannot be
  read with `flightmap-dev`. Read it in the console before sizing the `/v1/score` reserve (and an `/nhs` cap: audit I-9).
  NOTE: Logs Insights `StartQuery` is DENIED to
  `flightmap-dev`; read `[5XX]` lines with `filter-log-events --filter-pattern '"[5XX]"'` per log group.
  API Gateway's `5XXError` beyond these lines is the gateway's own (throttled
  invocations, malformed proxy responses).
- API Gateway access logs disabled (cost reasons). Enabling them needs more than
  the stage setting: the ACCOUNT has no CloudWatch role for API Gateway
  (`aws apigateway get-account` -> `cloudwatchRoleArn: null`, 2026-10-27), and
  `flightmap-dev` cannot create one: console work, if an abuse case needs it.
- Billing alarm: see `AWS_BILLING_ALARM_SETUP.md`. **NOT CREATED as of
  2026-09-08** — verified absent in `us-east-1`, the only region billing
  metrics publish to. See §3.4.

**Alarms, created 2026-09-02 (CLI, `flightmap-dev`); two RETUNED 2026-10-27 (Bill ran it); the two SES ones added 2026-11-23 (audit I-4: why their bars sit AT SES's review levels is in the script's header; Bill ran it with `--test` at 22:08 that day and all four emails arrived):**

| Alarm | Metric | Fires when |
|---|---|---|
| `london-flight-map-lambda-errors` | `AWS/Lambda` `Errors`, Sum, no dimension | any error across all 8 functions, >0 in 5 min (unchanged: one error a month in October, a real signal; a timeout counts as an error) |
| `london-flight-map-lambda-duration` | `AWS/Lambda` `Duration`, Maximum, no dimension | >25 s in **3 consecutive** 5-min windows: sustained slowness near the **29 s API Gateway integration cap** |
| `london-flight-map-api-5xx` | metric math over 15 min: `IF(e5 >= 2, e5 / req, 0)`, `e5` = `5XXError` Sum, `req` = `Count` Sum, `ApiName=london-flight-map` | **>= 0.5**: at least 2 failed AND at least half of all requests: an outage, not a blip |
| `london-flight-map-ses-bounce-rate` | `AWS/SES` `Reputation.BounceRate`, Maximum per hour, no dimension | **>= 5%**, SES's review level (audit I-4, 2026-11-23; Bill runs `scripts/create_ses_alarms.sh`) |
| `london-flight-map-ses-complaint-rate` | `AWS/SES` `Reputation.ComplaintRate`, Maximum per hour, no dimension | **>= 0.1%**, SES's review level: anyone marking our email as spam |

**Why retuned (2026-10-27).** AWS emailed that October had used 858 of the
account's 1,000 free alert emails. Both alarms fired on ONE bad 5-min window and
emailed on ALARM and again on OK: api-5xx ~560 emails (281 separate blips of a ~1%
background 5xx rate), lambda-duration ~146 (73, nearly all `/nhs` waiting up to
26 s on Overpass outside the bundled London snapshot). Replayed on October's own
metrics before applying: **0 false alarms** for both. Traffic is sparse (19% of
5-min windows see 5+ requests), so any "N bad windows in a row" count rule went
blind at night: a TOTAL outage replayed from every hour of October was caught
within an hour 43% of the time by the rate rule against a 47% ceiling for the
most sensitive rule possible (one failure, which would also have fired 100 false
alarms). The rest wait for traffic: no 5xx alarm can see an outage nobody asks.
**Claude Code refuses PutMetricAlarm as "audit tampering"**, so a retune is a
script Bill runs; the replay scripts and the pre-change config were in that
session's scratchpad (`alarms-before-2026-10-27.json` for rollback).

All five notify **`arn:aws:sns:eu-west-2:<AWS_ACCOUNT_ID>:sky-score-alerts`** (email
to Bill) on BOTH `ALARM` and `OK`, and all five use
`--treat-missing-data notBreaching` so a quiet API does not page anyone.

**The `london-flight-map-` prefix is load-bearing.** The `FlightMapObservability`
policy scopes `PutMetricAlarm` / `DeleteAlarms` / `SetAlarmState` to
`alarm:london-flight-map-*`, deliberately EXCLUDING the `sky-score-*` billing
alarms - so a leaked deploy key cannot delete the controls that notice a runaway
spend. **A new alarm named anything else cannot be managed by the deploy user.**

**THE PATH IS TESTED, NOT ASSUMED.** Forced to `ALARM` with `set-alarm-state` and
back to `OK`; both emails delivered. Re-test after any change to the topic or its
subscription:

```
export MSYS_NO_PATHCONV=1
AWS_PROFILE=flightmap aws cloudwatch set-alarm-state --region eu-west-2   --alarm-name london-flight-map-lambda-errors --state-value ALARM   --state-reason "path test, not a real fault"
# ...then set it back to OK
```

**Why testing it was not optional.** The subscription sat at
`PendingConfirmation` for its first hour, and EVERY surface said the setup
worked: the topic existed, all three alarms pointed at it, and `Publish message`
returned a MessageId and a green success banner. SNS accepts publishes to a topic
with zero confirmed subscribers, because that is a legal state. The only field
that disagreed was the subscription ARN, which literally reads
`PendingConfirmation` instead of an ARN, on a tab nobody visits. **Alerting is
the one system where no-error and working are furthest apart** - confirm the
subscription and force a transition, or the alarms are decorative.

**Gaps (deferred, see `AUDIT_REPORT.md`):**
- No centralised dashboard.
- No latency / error-rate SLO tracking.
- No external uptime checker (`status.underflight.app` subdomain
  recommended; not yet provisioned).
- ~~No DLQ on async Lambdas (audit item I6).~~ **Closed 2026-07-24 as moot** —
  all 8 API Lambdas are APIGW-synchronous (the 9th, NewsFunction, is run by hand), so there is no async invocation for a
  DLQ to catch.
- ~~**No log read for the deploy user** (added 2026-07-26).~~ **NOT TRUE as of
  2026-09-02** — re-measured against a real log group and proven by reading
  production output. `/aws-debug` works. The old entry had been recording a
  stale log-group NAME as a permissions wall; see Section 6.
- ~~**No metrics or alarms for the deploy user**~~ **CLOSED 2026-09-02.** The
  `FlightMapObservability` managed policy is created and attached to
  `flightmap-dev`; CloudWatch metrics, alarms and `lambda:ListFunctions` all
  work, and the three alarms above exist. Kept as a SEPARATE managed policy
  rather than merged into `FlightMapDeployPolicy`: AWS unions permissions across
  attached policies, so a mistake here cannot break deploys, and it detaches
  cleanly. **`apigateway:GET` was denied until 2026-09-04 and is now granted.**
  `cloudwatch list-metrics` remains the authoritative source for API dimension
  values regardless.

---

## 6. Common Debugging Recipes

> **✅ CORRECTED 2026-09-02 — `flightmap-dev` CAN read logs, and could not on
> 2026-07-26.** Re-measured against a REAL log group and proven by reading
> production output: `logs:FilterLogEvents`, `logs:GetLogEvents` and
> `logs:DescribeLogStreams` are **ALLOWED**. **`/aws-debug` works**; steps 1-3
> below are runnable as written.
>
> **Why the old claim survived, and the trap to avoid repeating.** The probe
> that "verified" the denial used the log-group name written down in
> `CLAUDE.md` — `.../ScoreFunction-LuxoNSLxJMva`. **A Lambda's log-group suffix
> changes whenever CloudFormation REPLACES the function rather than updating
> it**, and that name no longer exists; the live one is
> `.../ScoreFunction-AQH1Sxwg3LaF`. Querying a non-existent group returns
> `ResourceNotFoundException`, and a probe that treats any non-zero exit as
> "denied" records it as a permissions wall. **Resolve the name from
> `describe-log-groups` first; never hardcode a log-group suffix.**
>
> **NOTHING PROBED IS DENIED, as of 2026-09-04.** This paragraph listed
> `cloudwatch:DescribeAlarms`, `ListMetrics`/`GetMetricData` and
> `lambda:ListFunctions` as denied; all three are granted now, and so is
> `apigateway:GET`.
>
> **The history between matters more than the list.** On 3 September all four
> LOG verbs were denied as well, because `FlightMapDeployPolicy` had been
> REPLACED by its Observability statements rather than extended by them - so
> no deploy of any kind could run either. It was restored from
> `backend/iam-policy.json` on 4 September, and
> `scripts/check_aws_permissions.py` now reports **18 granted, 0 denied**.
>
> **Run that probe rather than reading this paragraph.** A permission is a
> timestamp, not a property, and this one has been recorded wrong in BOTH
> directions inside four days.
>
> The general lesson this repo already records for the log-retention work
> applies here too: **re-measure a recorded blocker before working around it.**
> This one cost the product a documented "we cannot support customers" gap that
> had stopped being true.
>
> Git Bash also mangles the leading slash in `/aws/lambda/...` arguments;
> prefix any such command with `export MSYS_NO_PATHCONV=1` or it fails with a
> misleading regex-validation error.

**API returning 5xx unexpectedly:**
1. Console → CloudWatch Logs for the Lambda (region eu-west-2). From the CLI
   you can at least resolve the log-group name:
   `export MSYS_NO_PATHCONV=1; AWS_PROFILE=flightmap aws logs describe-log-groups --log-group-name-prefix "/aws/lambda/london-flight-map" --region eu-west-2`
2. **When logs are unavailable, diagnose by side-effect elimination instead.**
   Identify the state a handler commits *between* its external calls, then
   query that state to bracket where it stopped. This is how the 2026-07-26
   signup `AccessDenied` was located without a single log line: a failed
   signup left no API key and no orphaned key, which places the denial before
   key creation and rules out the downstream call entirely.

**API returning 403 unexpectedly:**
- Per-route APIGW throttle. **`backend/template.yaml` `MethodSettings` is the
  authority and there are FOURTEEN per-route entries plus the ceiling.** This
  list named five of them, "updated 2026-07-26", until 2026-09-11 - and the
  nine it omitted (added 2026-09-07) include **the three tightest limits in the
  whole API**, so the one lookup this section exists for failed on precisely
  the routes most likely to trip. A list of mirrors that omits a mirror is
  worse than no list, because it reads as complete.

  Snapshot, 2026-09-11, tightest first - **re-read rather than trusting it**:

  | RPS/burst | Routes |
  |---|---|
  | **1/5** | `POST /v1/signup` |
  | **2/5** | `GET /nhs`, `GET /transport`, `POST /favourites`, `DELETE /favourites` |
  | **3/6** | `GET /epc`, `GET /sold-prices` |
  | **5/10** | `GET /badge`, `GET /favourites`, `GET /v1/changes`, `GET /v1/environment`, `GET /v1/regions` |
  | **10/20** | `POST /v1/score/batch` |
  | **40/80** | `GET /v1/score` |
  | **50/100** | stage-wide `*/*` ceiling - the circuit breaker, NOT a route limit |

  `/nhs` and `/transport` are deliberately the tightest: Overpass is a DONATED
  service and `/transport` calls TfL **unregistered**, twice per request. If
  `/transport` needs more room the fix is a TfL app key, not a bigger number.

  Guarded by `backend/tests/test_route_throttles.py`, which fails on a route
  with no entry, a phantom `ResourcePath`, and a duplicate declaration. A burst
  test will trip these.
  Read the live values with
  `aws apigateway get-stage --rest-api-id 2gjfdzg20c --stage-name prod --query 'methodSettings'`
  — and note that `MethodSettings` is **last-wins** on duplicates, so never
  add a second declaration above an old one.
- Missing/expired API key on `/v1/score*` paths.

**CORS errors in browser:**
- `Globals.Function.Environment.CORS_ORIGIN` is `'*'` since 2026-07-24 (audit
  A-0724-C1: it had been pinned to the legacy CloudFront URL, silently
  breaking all five consumer data panels on underflight.app for ~2 months).
- `signup` is the exception and keeps its own stricter in-code allow-list in
  `_origin_for_request`; `score` overrides to `'*'`. Check the specific
  Lambda before assuming which rule applies.

**CloudFront serving stale content:**
- Always invalidate after S3 upload: `--paths '/*'`.
- TTL on the distribution is set to default; explicit invalidation is the
  contract.

---

## 7. Cost Profile (steady-state)

Approximate monthly cost at near-zero traffic, all on AWS hackathon credits
through April 2027:

| Resource | Cost |
|---|---|
| Lambda (on-demand, 8 fns) | <$0.10 |
| API Gateway | <$0.10 |
| DynamoDB on-demand (4 tables, tiny) | <$0.25 |
| S3 (single 300 KB index.html, ~5 GB raster GeoTIFF as data only locally) | ~$0.05 |
| CloudFront (low-egress) | <$0.50 |
| **Total** | **<$1/month at zero traffic** |

**There is no billing alarm.** This line read "Billing alarm is set at $20 USD
as a tripwire" until 2026-09-08, stated flatly, and `ROADMAP.md` went on to
reason from "the $20 billing alarm" as an existing control while arguing about
free-tier drain. Measured: **zero CloudWatch alarms in `us-east-1`**, which is
the only region `AWS/Billing` publishes to, and zero alarms on
`EstimatedCharges` anywhere. The three alarms that exist are operational and
live in `eu-west-2`.

At <$1/month steady state the exposure is small, but the tripwire exists
precisely for the abnormal month — and a documented control that is not there
is worse than a known gap, because it is planned around. See §3.4 for the
creation steps and for the one thing this measurement could not rule out.

---

## 8. Change History

This file tracks the meta-rules; routine changes go in `CHANGELOG.md`.

| Date | Change |
|---|---|
| 2026-05-07 | Initial OPERATIONS.md created as part of Wave 9 enterprise readiness. PITR documented as one-time admin action pending IAM policy update. |

## Log-group retention is NOT declared in the template (found 2026-08-21)

A Lambda log group is created by AWS on the function's FIRST INVOCATION, with
no retention policy. `privacy.html` promises 30 days and
`scripts/check_log_retention.sh` is a blocking gate, so the sequence is:

1. deploy a function, or redeploy one whose group had been cleaned up
2. invoke it once - even a smoke test counts
3. the next preflight goes RED on that group

That happened on 2026-08-21: verifying the new consumer signup path by calling
the live endpoint created `/aws/lambda/london-flight-map-SignupFunction-vLApmPCZyQTD`
and the gate caught it immediately, which is the gate working.

Manual fix (flightmap-dev DOES hold `logs:PutRetentionPolicy`, unlike the
delete permissions it lacks):

```bash
export MSYS_NO_PATHCONV=1   # or Git Bash mangles the /aws/lambda path
AWS_PROFILE=flightmap aws logs put-retention-policy \
  --log-group-name "/aws/lambda/<function-log-group>" \
  --retention-in-days 30 --region eu-west-2
```

**Audited 2026-08-21:** the account holds **8 log groups, one per live Lambda,
every one at 30-day retention, and zero orphans**. The 6 orphaned groups recorded
in `CLAUDE.md` and `DRAFT_security_retention_passage.md` - including the signup
one said to hold raw emails from June and July - no longer exist. Re-measure a
recorded blocker before planning work around it.

To re-audit:

```bash
export MSYS_NO_PATHCONV=1
AWS_PROFILE=flightmap aws logs describe-log-groups --region eu-west-2   --query 'logGroups[].[logGroupName,retentionInDays]' --output text
```

Any row whose second column is `None` needs the command above.

**Durable fix, not yet done:** declare each group as an `AWS::Logs::LogGroup`
with `RetentionInDays: 30` in `backend/template.yaml`. Deliberately not done
blind - CloudFormation refuses to CREATE a log group that already exists, so
the existing groups would need importing into the stack first. Worth doing on a
session where the stack can be watched, not as a side effect of another change.
