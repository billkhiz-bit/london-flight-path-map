# Underflight, security one-pager

A pre-emptive answer to the "are you SOC 2 / ISO 27001" question that almost every B2B procurement team asks. **Underflight does not yet hold a third-party security attestation** (SOC 2 Type I/II, ISO 27001, Cyber Essentials Plus). Those are 6-12 month exercises with substantial fixed cost, sized for serving a customer base that justifies them. Underflight is pre-revenue; the attestation track will start once the first paying enterprise customer specifically requires it.

In the meantime, this document lists the controls that **are** in place today and the procedures that handle the questions a security questionnaire would raise. It is updated alongside the codebase; the canonical source is the linked AUDIT_REPORT.md, LICENSING.md, and METHODOLOGY.md.

**Last reviewed:** 2026-08-03 (previously stamped 2026-05-07 while the content had moved on three months)

---

## Reporting a vulnerability

If you've found a security issue (XSS, IDOR, IAM gap, secret leak, abuse vector, anything you'd want to disclose privately), reach out at **`support@skyscore.co.uk`** - the same address published in [`/.well-known/security.txt`](https://underflight.app/.well-known/security.txt) under RFC 9116. (This page named a personal Gmail until 2026-08-03, so the two disclosure routes gave different addresses; a reporter checking both had no way to know they reached the same inbox.) See also the contact in [`/.well-known/security.txt`](https://underflight.app/.well-known/security.txt) (RFC 9116 format).

Sole-developer, independent project. Reply timeline best-effort but typically within a working day for things that look real.

---

## Controls in place

### Scope of this document

Underflight has three deployment surfaces sharing one codebase: web (underflight.app), PWA (browser-installable), and native iOS / Android (Capacitor wrap, Codemagic-built, App Store + Play Store distribution). The controls below apply to all three unless flagged otherwise. The native wrap adds two surfaces with their own security stories: the `capacitor://` (iOS) / `https://localhost` (Android) WebView origin is locked down by the same CSP as the web origin; the Codemagic build pipeline accesses source code only (no user data). Full sub-processor list including Apple App Store + Google Play in [`SUBPROCESSORS.md`](./SUBPROCESSORS.md).

### Access control + least-privilege

- **Per-Lambda IAM policies** (no shared catch-all role). Each Lambda gets only the permissions it needs; the SAM template at [`backend/template.yaml`](./backend/template.yaml) enumerates them inline.
- **Tag-condition scoped IAM** on the signup Lambda's `apigateway:DELETE` and `apigateway:GET` for `/apikeys/*` — keys are tagged `CreatedBy=SignupLambda` at creation time (with a matching `aws:RequestTag` condition on POST) and only deletable by the same Lambda that created them. Audit ID: N-Code-1.
- **MFA required** on the AWS account root and admin IAM user (account-level setting; not in code).
- **No AWS access keys in source or git history.** Verified by `git log --all -S` across the
  full history for both `AKIA` and the EPC token: zero hits. `.env` and `backend/samconfig.toml`
  are gitignored and have never been committed.
- **No AWS credential exists in GitHub, and CI does not deploy** (corrected 2026-09-13,
  audit I18; measured with `gh api`: repository secrets `total_count: 0`, environments =
  `github-pages` only - no `production` - and the two deploy workflows had **never run**,
  against 293 runs of `ci.yml`). The only holder of the `flightmap-dev` credential is the
  developer laptop's `.env` / AWS profile; every deploy is run from there. The previous
  version of this bullet (2026-08-03) said the workflows authenticated with
  `secrets.AWS_ACCESS_KEY_ID` "sitting in GitHub" and that migrating them to OIDC was the
  outstanding remediation - it described workflow FILES that referenced a secret nobody
  had ever created, and so overstated the exposure to a procurement reader. Both dead
  workflows were deleted the same day (`deploy-backend.yml` could not have deployed - no
  `EpcBearerToken` override and no `samconfig.toml`; `deploy-frontend.yml` would have
  uploaded `index.html` with no `Cache-Control`, reintroducing a fixed defect). If CI
  deploys are ever wanted, `OPERATIONS.md` §3.7 is the OIDC procedure to build them on;
  static keys must not be added to GitHub to make the old files work.
- **`flightmap-dev` is a deploy user, not a read-only one, and is not the Lambda runtime
  identity.** `backend/iam-policy.json` grants `cloudformation:DeleteStack`, `s3:DeleteBucket`,
  `lambda:DeleteFunction`, `iam:CreateRole`, `iam:PutRolePolicy` and `iam:PassRole`. A leak
  of the laptop credential would therefore reach the full production stack. The Lambdas run under
  per-function roles SAM generates from the `Policies:` blocks in `backend/template.yaml`;
  no explicit `Role:` is declared.

### Authentication + authorisation on the API

- **API key required** on every `/v1/score*` endpoint (API Gateway Usage Plan; 10,000 requests/month free tier; per-key throttling at 2 req/s sustained, 5 burst). Requests and scores are the **same unit**: `/v1/score/batch` is denied to the free plan per-method (`RateLimit: 0`, answered as 429), so a request cannot carry more than one query. This corrects a line that survived until 2026-09-01 describing the quota and the ×100 batch multiplier as they stood before 2026-08-21.
- **Per-route APIGW throttle** of 1 RPS / 5 burst on `/v1/signup` to gate self-service abuse (audit ID: N-Code-2).
- **Self-service signup hardened**: CORS allow-listed to `https://underflight.app`, the legacy CloudFront URL and the two Capacitor WebView origins (`capacitor://localhost` iOS, `https://localhost` Android - the native app runs the same notify form; neither origin is reachable from a web browser) with no wildcard, one-key-per-email idempotency with consistent-read DDB, race-recovered orphan-key cleanup, structured `[SIGNUP_ORPHAN_KEY]` log prefix for CloudWatch alarming.
- **Analytics scope**: every page counts through our own `js/count.mjs`, served from our origin, since 2026-10-11. **No third-party script runs on any product page** (the one exception is the `/prototype/` 3D demo, which loads three.js from jsDelivr: since 2026-10-16 every module it fetches carries a SHA-384 in the import map, so a changed file is refused, held by `tests/test_prototype_integrity.py`), so the one on `/score-demo/` - the page that mints and displays a free-tier API key - can no longer read that key (audit M6, closed; it had been recorded as an accepted trade on 2026-09-14, then pinned with SRI on 2026-10-07). The module sends GoatCounter's `/count` endpoint the page's path, its title as served, the referrer without its query, screen size, an event flag, and the three `utm_*` campaign tags; never the rest of a page's address, which can hold a postcode (audit 2026-10-09 I-1: GoatCounter's own script sent the whole query string). The demo's funnel events are unchanged.
- **Favourites endpoint** uses an opaque `X-Device-Token` UUID header (audit C3 mitigation; capability-based, not identity-based — anyone learning a token can use it). Documented limitation; identity-based auth is on the roadmap if PII expands.

### Encryption + data residency

- **All data processed in AWS eu-west-2 (London)** for UK data residency, **with two documented exceptions**: `/nhs` sends lat/lon to Overpass in Germany, and the key-gated `POST /v1/chat` sends the caller's question and postcode to AWS Bedrock in `us-east-1`. Both are recorded in `SUBPROCESSORS.md` §5 (rows 11 and 18). Corrected 2026-09-07: this line was unqualified for a month after `/v1/chat` was restored.
- **TLS 1.2+** end-to-end (CloudFront, API Gateway, Lambda, S3 all default-on; HTTPS-only).
- **DynamoDB encryption at rest** with the AWS-OWNED key - DynamoDB's default, which is what all four tables carry (`SSEDescription` is absent on every one, re-measured 2026-09-14). This said "AWS-managed KMS" until then (audit M5); that is a different key class, one the account would see in KMS and be billed for, and none is configured. Customer-managed KMS is available on the Enterprise tier when required.
- **No card data, no special-category PII**. Sole PII processed is the email address provided to `/v1/signup` for API-key issuance.

### Application-layer defences

- **XSS sweep**: every `innerHTML` interpolation that touches third-party data (OSM, TfL, Land Registry, NHS, postcodes.io, autocomplete user input, borough/postcode strings) wrapped in `escapeHtml`. URL allow-list `safeUrl` for `href` from community sources. Audit IDs: N-Sec-1, N-Sec-2, N-Sec-3.
- **Content Security Policy** enforcing on every deployed HTML page that runs script (the script-free generated pages under `area/`, `open-data/` and `talks/` carry none, which leaves nothing for one to restrict; corrected 2026-10-05, audit M-5, from "all nine") (consumer site, prototype, score-demo + api-docs + status, /api, /pricing, /privacy, /changes). This said "five" until 2026-08-03, which *understated* the coverage - the four B2B funnel pages were protected and uncredited. Per-page allow-lists; no `'unsafe-eval'`; `frame-ancestors 'none'`; `base-uri 'self'`; `form-action 'self'`. Plus `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin` on every page.
- **Response headers (2026-09-28):** every CloudFront behaviour, including `/badge`, is on the custom `sky-score-security-headers` policy: `Permissions-Policy: accelerometer=(), camera=(), geolocation=(self), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()`, `X-Frame-Options: DENY` (the only thing enforcing the pages' `frame-ancestors 'none'`, which a meta CSP cannot), plus HSTS, nosniff and a strict referrer policy. No CSP header, deliberately: it would blank the prototype. Guarded by `scripts/check_deploy_drift.sh`.
- **Bedrock cost-abuse prevention**: all five Bedrock Lambdas (chat, multi_agent, analyze_image, analyze_document, report) and their API Gateway routes were removed on 2026-05-07 after a smoke test found them anonymously invokable. **`chat` was restored on 2026-08-06** as a retrieval-only assistant and is the only one back; the other four live in git history alone. The abuse controls that made restoring it acceptable: `POST /v1/chat` is **API-key gated**, is **denied to every self-service key** (`RateLimit: 0` on `ScoreFreeUsagePlan`, verified live), and the model never supplies data - context comes from invoking the score function directly and `verify_answer()` discards any reply containing a number absent from that payload. That control has fired in production. Corrected 2026-09-07: this bullet said the routes were "removed entirely" for a month after one came back.
- **Input never reaches a URL path unvalidated** (added 2026-09-07 after an audit). `lookup_postcode` - the single funnel both resolution tiers pass through - rejects anything but `^[A-Z0-9]{1,8}$` before the value is interpolated into a postcodes.io URL. `urllib.parse.quote` defaults to `safe='/'` and `.` is always safe, so `../outcodes/SW11` previously survived into a PATH segment, reached a differently-shaped endpoint and produced an unauthenticated **500 with a JSON body from `/badge`** - the one response that endpoint must never give, since it renders inside an `<img>` on a third-party listing page. Bounded SSRF (host-locked, no scheme or host control) rather than an open one. `str.isalnum()` is deliberately NOT used: it is true for Cyrillic letters and Arabic-Indic digits, so it answers a question about characters when the question is about ASCII. Regression test asserts both directions.
- **The device token is generated from `crypto.getRandomValues`**, not `Math.random` (changed 2026-09-07). That token IS the DynamoDB partition key for `/favourites`, so it is the only authorisation that store has - and the previous fallback's own comment defended it as "weaker entropy but still passes the Lambda's format check", which is true and is the wrong test. V8's `Math.random` is xorshift128+, whose state is recoverable from a short run of outputs. 128 bits now, against `randomUUID`'s 122, and `getRandomValues` exists in every browser that lacks `randomUUID` - including the non-secure contexts where that branch is actually reached.
- **Live aircraft feature removed** pending OpenSky Network licensing (Ticket #835285 with OpenSky open since 2026-05-07).
- **`AllowedPattern '^.+$'`** on every `NoEcho` SAM parameter (currently `EpcBearerToken`); empty / missing token at deploy time fails CloudFormation parameter validation before the changeset runs. Audit ID: I-A-equivalent.
- **No npm *dependency* ships to the browser, but three VENDORED third-party libraries do** (corrected 2026-10-09, audit M-3; this line said "zero third-party code ships to the browser from npm", which stopped being true when the free street report's QR code arrived). `package.json` has an *empty* `dependencies` block — every npm package is a `devDependency` (ESLint, Prettier, html-validate, Playwright), there is no build step, and nothing from `node_modules` reaches production. The three copied into the repo and served are **d3 v7.9.0** (`js/vendor/d3.v7.min.js`, the full map and the front page), **Swagger UI 5.33.0** (`score-demo/vendor/`, the API reference) and **qrcode-generator 2.0.4** (`js/vendor/qrcode-generator-2.0.4.mjs`, the free report's QR code; byte-identical to `dist/qrcode.mjs` in the npm 2.0.4 tarball, checked 2026-10-09). **None is in `package.json`, so neither `npm audit` nor Dependabot can raise an advisory against them**: check each against its upstream advisories when touching it, and before quoting this page. Verified 2026-07-27: `npm audit --omit=dev` reports **0 vulnerabilities**, while the full dev tree carries a changing handful of advisories in the linting toolchain (5 on 2026-09-14, 2 of them high; this sentence said "4 high" for weeks - audit M7 - and the number is `npm audit`'s to report, not this page's). Those affect developer machines only and are reported as advisory by `/preflight`. **On 2026-10-08 the full tree read 0 as well**: all seven advisories then open (high, a denial of service in `braces` up to 3.0.3, which has no patched release) came in through stylelint, which had never worked here - it could not parse `index.html` - so it was removed rather than patched. Re-run `npm audit` before quoting a number. An earlier version of this line claimed a flat "`npm audit` clean (0 vulnerabilities)", which stopped being true as the dev tree aged.

### Operational visibility

- **CloudWatch logs** on every Lambda invocation. Structured `[SIGNUP_ORPHAN_KEY]` prefix on the orphan-key path for metric filter / alarm setup.
- **Log retention is 30 days — REMEDIATION PERFORMED AND VERIFIED 2026-08-07.** This section once claimed "default 90-day retention"; that was wrong (corrected 2026-07-26), and the truth was that log groups created implicitly by Lambda have **no** retention policy at all, so every group read `retentionInDays: none`, i.e. *Never Expire*, for the life of the project. **Now done, and verified by re-reading the AWS API rather than by trusting the console:** the widened deploy policy in `backend/iam-policy.json` was applied, **7 groups were deleted** and **30-day retention set on the 7 that remain** (`Score`, `Favourites`, `Epc`, `SoldPrices`, `Transport`, `Nhs`, `Chat`). An earlier attempt on 2026-07-26 was reported done and was found unchanged, which is why the verification here is a fresh `describe-log-groups` read and not a dashboard glance.
  - **The count was 14, not the 13 recorded here for weeks.** Restoring `chat` on 2026-08-06 added an eighth active function and left its predecessor's group behind, so there were two `ChatFunction` groups differing only in CloudFormation suffix. The dead one (`wzeXuMdafiCz`) was deleted and the live one (`LuxoNSLxJMva`) kept.
  - **Scope of the personal-data exposure, now cleared:** the signup Lambda logged raw email addresses between 2026-06-26 and 2026-07-23, when the code path was fixed. Those entries sat in the `SignupFunction` log group. **That group was deleted outright rather than aged out** — under GDPR storage limitation those are different remedies, and only deletion actually removes the data.
  - **Enforced, not just done.** `scripts/check_log_retention.sh` runs as a blocking preflight stage and asserts that AWS matches whatever `privacy.html` §2d claims, in both directions. It derives the expected function set from `backend/template.yaml`, so a restored or removed Lambda updates the check automatically.
  - **One residual gap, stated rather than hidden:** Lambda recreates a deleted log group on the next invocation **with no retention policy**. The `SignupFunction` group will therefore reappear at *Never Expire* the first time somebody signs up, and stays that way until retention is set on it again. The preflight check will catch it and go red; nothing silently regresses, but it is a manual step each time, and the durable fix is to declare retention in `template.yaml` rather than applying it by hand.
- **Public status page** at <https://underflight.app/score-demo/status.html> ping-checks all live endpoints every 60s.
- **Self-performed audits** quarterly via the 3-agent + manual process documented in [`AUDIT_REPORT.md`](./AUDIT_REPORT.md). External penetration test deferred until first paying enterprise customer.
- **Billing alarm setup runbook** in [`AWS_BILLING_ALARM_SETUP.md`](./AWS_BILLING_ALARM_SETUP.md). Threshold $20 USD; would have caught today's "AI Lambda routes left open" defect within hours.

### Supply chain + sub-processors

- **AWS** is the primary sub-processor of customer data (eu-west-2). **Corrected 2026-08-03:**
  this line previously said AWS was the *sole* sub-processor. It is not — a user-typed postcode
  reaches **api.postcodes.io** from the web app, the native app and the score Lambda's Tier-2
  resolver, and this register defines that postcode as customer data. See
  [`SUBPROCESSORS.md`](./SUBPROCESSORS.md) row 4 for the full list; see
  [`LICENSING.md`](./LICENSING.md) for data-source licensing.
- **Cloudflare** provides DNS and domain-registration only (no access to API requests, responses, or customer data).
- **GoatCounter** provides consumer-site analytics on the marketing surface only (no API traffic, no PII, EU-hosted).
- **The Lambdas have no third-party Python dependencies at all** — every handler imports only the standard library plus the `boto3`/`botocore` provided by the AWS runtime. There are no per-Lambda `requirements.txt` files (an earlier version of this line claimed there were), so the backend has no PyPI supply-chain surface to audit. Frontend/tooling dependencies are tracked in `package.json` and `npm audit` runs as part of the [`/preflight`](./.claude/skills/preflight/SKILL.md) check before every commit.
- **The native build tooling under `mobile/` is a separate dependency tree, and it is where every open Dependabot alert lives (measured 2026-09-18: all 26 were in `mobile/package-lock.json` and `mobile/Gemfile.lock`; the root tree had one moderate, dev-only).** None of it ships to a user: it is the Capacitor CLI, the icon generator and fastlane, run on the machine that builds the apps. `npm audit fix` on 2026-09-18 took the npm side from 11 to 7 by pruning orphaned sub-trees and lifting `brace-expansion`, `minimatch` and `tmp`; **the remaining 7 (incl. the `tar` critical and `sharp`) all sit inside `@capacitor/assets@3.0.5`, the latest release, which pins `sharp 0.32.6` exactly and a nested v5 Capacitor CLI.** They are accepted as an upstream-pinned dev-tool residual, revisited at each native release: an `overrides` bump of a pinned `sharp` would fail on the next `build:assets`, unobserved until a release. The `Gemfile.lock` side (`faraday`, `jwt`, `excon`, `json`) is fastlane's and is updated with the next native release, where the pipeline it feeds gets exercised.

### Code + change discipline

- **Pre-commit `/preflight`** runs ESLint, Prettier, html-validate, ruff (Python), and the Python test suite (**362 tests** across backend and root: 171 backend + 191 root, counted 2026-08-03). Blocking on any new error.
- **Commit hygiene**: per-feature atomic commits, full SHA citations in CHANGELOG, audit-finding IDs referenced inline.
- **Public CHANGELOG** at [`CHANGELOG.md`](./CHANGELOG.md) with the security-relevant items grouped by release.

---

## Procedures

### Incident response

For a confirmed security incident affecting customer data or the production API:

1. **Triage** within 4 hours of report: confirm impact, identify affected accounts/keys.
2. **Containment**: rotate any compromised secrets immediately (API keys via APIGW console; EPC bearer via the MHCLG dashboard; AWS access keys via IAM); revoke API keys with `apigateway:DELETE` (Lambda or console); isolate Lambdas via API Gateway throttle to 0 RPS if needed.
3. **Notification**: any customer whose data is at risk gets a same-day notification.
4. **Post-mortem**: written in the relevant audit report (`AUDIT_REPORT.md`) within 72 hours; published in CHANGELOG with the fix commits cited.

### Disaster recovery

- **RTO**: 24 hours from confirmed loss to restored service.
- **RPO**: 1 hour for customer-facing state (signup table, favourites table). **Met.** DynamoDB Point-in-Time Recovery is enabled on **all four tables** in [`backend/template.yaml`](./backend/template.yaml), not merely planned - this section described it as a pending 1-click console action until 2026-08-03, understating the actual recovery posture.
- **Source code**: GitHub remote at <https://github.com/billkhiz-bit/london-flight-path-map>; mirrored locally at the canonical `%USERPROFILE%\projects\` clone. Recovery is `git clone` + `sam deploy` (~15 min wall-clock).
- **Single-region deployment** (eu-west-2). Multi-region failover available on Enterprise tier when contractually required; not built ahead of demand.

### Data subject requests (GDPR)

PII processed: email (and optionally name) for API key issuance. **Holders, inventoried 2026-09-14 (audit M5) - the erasure step below must reach every one:**

- the `london-flight-map-signups` DynamoDB table row;
- the API Gateway key itself, TWICE: its `name` is `SkyScoreUserKey-<email with @ and . substituted>` and its `description` carries the email verbatim (and the name if given). Deleting the key deletes both;
- CloudWatch, request lines (2026-09-28): the score Lambda writes one `[API_REQUEST]` line per call - method, route, status and the API key ID, never the key value, the query string, the postcode, the IP or the user agent (`backend/tests/test_request_log.py`). The same day, 15 degraded-lookup warnings in `score`, `sold_prices` and `nhs` that wrote a FULL postcode or 4 dp coordinates (~11 m) were cut to the district and 2 dp (~1 km); `backend/tests/test_log_privacy.py` parses every Lambda and reds on a raw postcode or coordinate reaching a logger call. privacy.html s2d says exactly this.
- CloudWatch: the signup Lambda logs the API key ID only, never the email, since 2026-07-23 (the earlier entries were deleted with their log group - see above). The `chat` Lambda logs the ungrounded NUMBERS and the question's LENGTH at WARNING when it discards an answer (`[CHAT_UNGROUNDED]`); until 2026-09-28 it logged the first 120 characters of the question itself, which privacy.html never covered. Questions are not stored anywhere. `backend/tests/test_log_privacy.py` treats `question` as a protected name.

For an SAR / delete-my-data / data-export request, email `support@skyscore.co.uk` - the address privacy.html and SUBPROCESSORS.md both already publish. This page named a personal Gmail until 2026-08-03, so a data subject following the privacy notice and one following this document were told to write to different places. Manual workflow:

1. **SAR (Subject Access Request)**: query the SignupsTable by email; export the row as JSON; redact internal log identifiers; reply within 30 days per Article 12.
2. **Delete**: `apigateway:DELETE` the issued key (this removes the two copies of the email the key carries in its name and description); `dynamodb:DeleteItem` the SignupsTable row; then a CloudWatch Logs Insights query for the key ID across the signup group, and for the subject's address across the chat group's `[CHAT_UNGROUNDED]` lines, deleting matches with `delete-log-event` (best-effort; CloudWatch retains aggregate metrics that can't be deleted per-event, and the 30-day retention ages the rest out).
3. **Data portability**: same as SAR, formatted as JSON.

Lawful basis for processing the email: **Article 6(1)(f) legitimate interest** (issuing and managing access credentials for the API the user signed up to). LIA on file; available on request.

### Vulnerability disclosure

> **`.well-known/security.txt` points here as of 2026-09-07.** Its RFC 9116
> `Policy:` field had pointed at `LICENSING.md`, so a researcher following
> the machine-readable pointer was shown a data-source licence table instead
> of the safe-harbour terms and triage timeline below - which is exactly what
> that field is opened to find, and usually before deciding whether to test
> anything at all.

Per `/.well-known/security.txt`. We commit to:

- Acknowledge receipt within 1 working day.
- Provide an initial triage assessment within 5 working days.
- Credit the reporter publicly (with consent) once the issue is fixed.
- Not pursue legal action against good-faith research that follows responsible-disclosure norms (no destructive testing on prod, no targeting of other users' data).

---

## What we do *not* yet have

To be transparent (procurement teams catch overstated claims):

| Control | Status | When |
|---|---|---|
| SOC 2 Type I / II | 🔴 Not yet | Multi-year track; starts once first enterprise customer requires it (~£8-15k/yr Drata/Vanta) |
| ISO 27001 | 🔴 Not yet | Same |
| Cyber Essentials (basic) | 🟡 Planned | Self-assessment, about GBP 384 inc. VAT for a micro organisation (IASME standard fee). Before applying: an admin IAM user for daily AWS work instead of root, and MFA on every cloud service - v3.3 (from 27 Apr 2026) fails an application outright otherwise |
| Cyber Essentials Plus | 🔴 Not yet | Adds a technical audit (~GBP 1.5k+); when first UK enterprise customer asks |
| Independent penetration test | 🔴 Not yet | Commission when a buyer's security questionnaire asks for a recent report (a test is a snapshot, so one bought unasked is bought twice); CREST-accredited, fixed scope. Get current quotes - the old ~GBP 3-5k figure is an unverified estimate |
| Automated scanning | 🟢 **Passive OWASP ZAP baseline, 2026-09-29** | Site 0 fail / 16 warn, API 0 fail / 5 warn. Three findings fixed the same day: the vendored Swagger UI (bundled DOMPurify 3.1.4 with known CVEs, now 5.33.0 / 3.4.13), HSTS + nosniff on every API response (guarded by `backend/tests/test_security_headers.py`), and a notify form with no method. The re-scan still flagged five 403s that API Gateway answers itself (a path with no route never reaches a Lambda); since 2026-09-30 its `DEFAULT_4XX`/`DEFAULT_5XX` gateway responses carry both headers too, with the default body template pinned so error bodies are unchanged. The rest are recorded trade-offs (meta CSP and 'unsafe-inline', GoatCounter without SRI, CORS `*`) or false positives. **A baseline scan is not a penetration test** |
| DPA template | 🔴 Not yet | CommonPaper / PandaDoc UK template; 2-3 hr legal review when first asked |
| MSA template | 🔴 Not yet | CommonPaper SaaS MSA + Underflight schedule; 1-day legal effort |
| Professional indemnity / cyber liability insurance | 🔴 Not yet | Hiscox / Markel quote ~£400-800/yr for solo dev pre-revenue; purchase when a contract specifically requires it |
| Customer-managed KMS encryption | 🟡 Available on request | Default is the AWS-owned key (DynamoDB default; no KMS key in the account) |
| Multi-region failover | 🟡 Available on Enterprise tier | Default is single-region eu-west-2 |
| 99.9%+ uptime SLA | 🟡 Best-effort, not contractual | Will offer 99.5% on Professional / 99.9% on Enterprise once first customer commits |

If a procurement questionnaire requires any of the above as a hard pre-condition, please ask explicitly so we can quote the cost + timeline.
