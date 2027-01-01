# Underflight — CLI orchestration for web + PWA + native iOS/Android.
#
# Wraps the deploy / build / submit commands behind short targets so the
# whole release pipeline is `make` away. Most targets shell out to the
# canonical commands documented in OPERATIONS.md, mobile/CODEMAGIC_SETUP.md,
# mobile/ANDROID_BUILD.md, and mobile/RELEASE_CHECKLIST.md — this file is
# the keyboard-shortcut layer, not a new pipeline.
#
# Usage:
#   make help              List all targets
#   make web-deploy        Upload index.html + invalidate CloudFront
#   make pwa-deploy        Upload manifest, sw.js, icons
#   make android-build     Build signed AAB locally via gradle
#   make android-upload    Upload AAB to Play Console internal track
#   make ios-trigger       git push (Codemagic auto-builds on push)
#   make ios-submit        fastlane deliver — submit latest TestFlight build for App Store review
#   make score-book        Score a book of addresses offline to CSV (no API quota)
#   make preflight         Run quality checks
#
# Requires (install once per machine):
#   - GNU Make. Windows: not installed by default. Get via either:
#       choco install make           (Chocolatey)
#       scoop install make           (Scoop)
#       winget install GnuWin32.Make (winget)
#     CORRECTED 2026-08-04: this used to say "or use the equivalent npm-script
#     aliases in package.json instead (e.g. `npm run deploy:web`)". THERE ARE
#     NO deploy:* npm scripts. package.json has lint/test/preflight aliases and
#     no deploy aliases at all, so on a machine without GNU Make — which is the
#     default state of this one, `make` is not on PATH in Git Bash — the
#     documented fallback did not exist and the deploy commands had to be run
#     by hand. That is a contributing cause of audit finding 38: eleven live
#     files reached production by hand-upload with no deploy command anywhere.
#     RESOLVED 2026-09-18: `python scripts/make.py <target>` (or
#     `npm run make -- <target>`) runs any target in THIS file without GNU
#     Make. It reads the Makefile, so there is nothing to keep in step; it
#     refuses constructs it does not implement ($(shell), ifeq, include...)
#     rather than guessing, and tests/test_make_runner.py parses this whole
#     file on every preflight. `--dry-run` prints the expanded commands.
#   - AWS CLI v2 with `flightmap` profile configured
#   - Node + npm (for the asset pipeline)
#   - Android Studio (for the GUI-based AAB build) OR a JDK + the Android
#     SDK on PATH (for `make android-build` via gradle CLI)
#   - Ruby + fastlane (`gem install fastlane`) for store-submission targets

AWS_PROFILE_NAME ?= flightmap
AWS_REGION       ?= eu-west-2
S3_BUCKET        ?= london-flight-map-frontend
CF_DISTRIBUTION  ?= EGSSPJKLFL33M

# Used by Codemagic build trigger; expected in env or .env file.
# Get a token at codemagic.io → Teams → Personal account settings → User API tokens.
CMG_API_TOKEN ?=
CMG_APP_ID    ?=

.PHONY: help
help:
	@echo "Underflight Makefile — common targets:"
	@echo ""
	@echo "  Web / PWA"
	@echo "    fonts-deploy        Upload self-hosted fonts/ (runs FIRST in web-deploy-all: sw.js precaches them)"
	@echo "    web-deploy          Upload js/ modules + the map (index.html, at /map/) + privacy/pricing/changes/terms/api/how-it-works/about"
	@echo "    home-deploy         Upload the front page (home/index.html, at /) + /reports/ + the /preview/ redirects"
	@echo "    data-deploy         Upload data/ boundaries + borough-extra + quiet datasets (run BEFORE pwa-deploy)"
	@echo "    pwa-deploy          Upload manifest, sw.js, icons (PWA assets)"
	@echo "    deeplinks-deploy    Upload .well-known/apple-app-site-association + assetlinks.json"
	@echo "    demo-deploy         Upload score-demo/ (Swagger UI, openapi.yaml, status)"
	@echo "    prototype-deploy    Upload prototype/index.html (Underflight Radar)"
	@echo "    meta-deploy         Upload robots.txt, sitemap.xml, .well-known/security.txt, preview.png"
	@echo "    area-deploy         Sync the 99 borough pages + area/index.html (rebuild them first)"
	@echo "    talks-deploy        Sync talks/ PDFs + index.html (the write-ups; standalone, not in web-deploy-all)"
	@echo "    open-data-deploy    Upload open-data/ (borough CSV + its page; rebuild with the area pages)"
	@echo "    planes-deploy       Sync data/planes/ (planes overhead per district; --check first, gitignored build)"
	@echo "    planes-hours-deploy Sync data/planes-hours/ (when in the day they pass; --check --strict first)"
	@echo "    planes-layer-deploy Sync data/planes-layer/ (the full map's planes overhead pictures; --check --strict first)"
	@echo "    streets-deploy      Sync streets/ (the full map's street pictures from OS open data; --check --strict first)"
	@echo "    bay-area-deploy     Upload bay-area/ (the Bay Area flight-path page + its noise picture)"
	@echo "    news-deploy         Sync news/ (each issue of Underflight news as a page; --check first)"
	@echo "    web-deploy-all      fonts + web + data + pwa + demo + prototype + area + meta + open data + bay area + news"
	@echo ""
	@echo "  iOS (Codemagic-driven)"
	@echo "    ios-trigger         git push origin master (Codemagic auto-builds)"
	@echo "    ios-build-status    Show recent Codemagic builds (needs CMG_API_TOKEN)"
	@echo "    ios-submit          fastlane deliver — submit latest TestFlight build for review"
	@echo ""
	@echo "  Android (local-build)"
	@echo "    android-sync        npm run sync inside mobile/ (refresh www + cap sync)"
	@echo "    android-assets      npm run build:assets (regenerate icons + splash)"
	@echo "    android-build       gradle bundleRelease (produces signed AAB)"
	@echo "    android-fingerprint Print SHA-256 of release keystore (for assetlinks.json)"
	@echo "    android-upload      fastlane supply — upload AAB to Play Console internal track"
	@echo "    android-promote     fastlane supply — promote internal track to production"
	@echo ""
	@echo "  Quality"
	@echo "    preflight           Run all quality checks (ESLint, html-validate, prettier, ruff, pytest, drift)"
	@echo "    test-pwa            Smoke test the PWA via Playwright (needs local server running)"
	@echo ""
	@echo "  B2B"
	@echo "    score-book          Score a CSV of postcodes offline: make score-book IN=book.csv OUT=scored.csv"
	@echo ""
	@echo "  Variables (override on the command line):"
	@echo "    AWS_PROFILE_NAME=$(AWS_PROFILE_NAME)  AWS_REGION=$(AWS_REGION)"
	@echo "    S3_BUCKET=$(S3_BUCKET)  CF_DISTRIBUTION=$(CF_DISTRIBUTION)"

# ---------------------------------------------------------------------------
# Web / PWA deploy
# ---------------------------------------------------------------------------

# THE BOOK A DEMO LINK (2026-10-29). js/count.mjs DEMO_BOOKING_URL holds it and every page that carries it must
# read the same (tests/test_demo_booking_link.py). It was a placeholder until Bill's Calendly page existed (live
# 2026-10-30), and a placeholder on a live page is a button that goes nowhere, so web-deploy, demo-deploy and
# home-deploy (which upload the four pages and js/; the front page joined 2026-10-30) run this first and refuse one.
# web-deploy-all runs it before anything uploads.
# grep's exit status is read whole (2026-10-30 review): 0 = a placeholder found, 1 = none, anything else = a file it
# could not read (moved or renamed), which must refuse too, never pass as "no placeholder".
.PHONY: booking-link-check
booking-link-check:
	@rc=0; grep -l "calendly.com/SET-ME" js/count.mjs pricing.html api/index.html score-demo/index.html home/index.html || rc=$$?; \
	if [ $$rc -eq 0 ]; then \
		echo "FAIL: the Book a demo link is still the placeholder in the files above."; \
		echo "Put the Calendly link in js/count.mjs DEMO_BOOKING_URL and in each page, then run the tests."; \
		exit 1; \
	elif [ $$rc -ne 1 ]; then \
		echo "FAIL: booking-link-check could not read every file it checks (grep exit $$rc): has one moved?"; \
		exit 1; \
	fi

.PHONY: web-deploy
web-deploy: booking-link-check
	# js/api-base.js is the shared API base URL (window.API_BASE) that
	# index.html and both score-demo pages load. It had no make target until
	# 2026-07-25 — editable but never actually deployed, which matters most
	# for the pending api.underflight.app switchover. Uploaded first so a
	# fresh index.html never reads a stale base. no-cache keeps browsers
	# revalidating; sw.js serves it network-first for the same reason.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp js/api-base.js \
		s3://$(S3_BUCKET)/js/api-base.js \
		--content-type "application/javascript" \
		--cache-control "no-cache" --region $(AWS_REGION)
	# The ES modules under js/: the runway geometry (flight_geometry.mjs, moved
	# from scripts/ on 2026-10-03), the street report (street_report.mjs, one
	# holder with scripts/address_noise_report.mjs), the front page's engine
	# (home-engine.mjs) and the report page's script (street_report_page.mjs).
	# This target owns js/; home-deploy uploads the same four to the same keys,
	# so a front page deployed on its own never fetches a module the origin lacks.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp js/ \
		s3://$(S3_BUCKET)/js/ \
		--recursive --exclude "*" --include "*.mjs" \
		--content-type "application/javascript" \
		--cache-control "no-cache" --region $(AWS_REGION)
	# --cache-control "no-cache" added 2026-09-08 (audit s4). index.html
	# shipped with NO Cache-Control at all - verified against the live origin,
	# which returned Content-Type and nothing else - so browsers fell back to
	# HEURISTIC freshness (commonly a tenth of the Last-Modified age) and could
	# pin the entire application shell for an arbitrary period. A CloudFront
	# invalidation cannot reach that copy, and neither can an sw.js bump: the
	# service worker's Cache Storage is a different layer, which is exactly how
	# borough-extra.json served a user days-stale crime figures and took 14
	# bumps that were powerless to fix it.
	# `no-cache` means "store it, but revalidate before use", NOT "do not
	# store" - so this costs a conditional request and returns 304, and never
	# a stale shell. Same reasoning, same value, as borough-extra.json in
	# data-deploy. The map is sw.js's app shell (/map/), so the offline path
	# is unaffected either way.
	#
	# AT map/index.html SINCE 2026-10-06: the front page (home/index.html,
	# home-deploy) took the root key, and the full map moved to /map/. The
	# SOURCE stays index.html because a dozen scripts write generated blocks
	# into it by that name. This target no longer writes the root key at all,
	# so run it BEFORE home-deploy (web-deploy-all does): /map/ must exist
	# before the front page starts linking to it.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp index.html \
		s3://$(S3_BUCKET)/map/index.html \
		--content-type "text/html" \
		--cache-control "no-cache" --region $(AWS_REGION)
	# NB: the CloudFront function sky-score-rewrite-index rewrites
	# extensionless paths to <path>/index.html, so these MUST land at
	# <name>/index.html keys. A flat "privacy" key is never served (the
	# pre-2026-07-23 version of this target uploaded there — dead object,
	# live /privacy was actually serving a manually-uploaded copy).
	#
	# --cache-control "no-cache" on EVERY page below, not index.html alone
	# (2026-09-13, audit I1 of 2026-09-11). The 2026-09-08 fix above stopped
	# at the shell; the five uploads directly beneath it in the SAME target
	# were left bare, so /privacy and /terms - the legal documents - could pin
	# in a reader's browser under heuristic freshness with no deploy able to
	# dislodge them. Measured at the origin before this change: nine HTML
	# pages served no Cache-Control at all (these five, the three under
	# score-demo/ and prototype/). The reasoning is the block above; the
	# value is the same so the policy is one policy: a hand-edited page
	# revalidates, a generated area page (area-deploy) is cacheable for an
	# hour. scripts/check_deploy_drift.sh asserts it on every page it lists.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp privacy.html \
		s3://$(S3_BUCKET)/privacy/index.html \
		--content-type "text/html" \
		--cache-control "no-cache" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp pricing.html \
		s3://$(S3_BUCKET)/pricing/index.html \
		--content-type "text/html" \
		--cache-control "no-cache" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp changes.html \
		s3://$(S3_BUCKET)/changes/index.html \
		--content-type "text/html" \
		--cache-control "no-cache" --region $(AWS_REGION)
	# terms.html added 2026-08-05. Same extensionless-key rule as privacy and
	# pricing: it MUST land at terms/index.html or /terms is never served. This
	# is the liability page, so an unpublished copy means the one document that
	# allocates risk exists only in git.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp terms.html \
		s3://$(S3_BUCKET)/terms/index.html \
		--content-type "text/html" \
		--cache-control "no-cache" --region $(AWS_REGION)
	# api/index.html had NO target until 2026-08-03 - editable, deployed, and
	# uploaded by hand. It is the B2B landing page, so a stale copy sells the
	# product on claims the code no longer honours - exactly what it was doing
	# (Ofsted as a live source, the DEFRA raster tier as primary).
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp api/index.html \
		s3://$(S3_BUCKET)/api/index.html \
		--content-type "text/html" \
		--cache-control "no-cache" --region $(AWS_REGION)
	# The approach strip's pictures (2026-10-26), BEFORE the page that names them. The folder name is the
	# cache-buster (a new render is strip_v8, never new files under strip_v7), so they cache for a year; each
	# format gets its type by hand, as the CLI's guess for .avif depends on the machine's mime table.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp how-it-works/img/ \
		s3://$(S3_BUCKET)/how-it-works/img/ \
		--recursive --exclude "*" --include "*.avif" \
		--content-type "image/avif" \
		--cache-control "public,max-age=31536000,immutable" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp how-it-works/img/ \
		s3://$(S3_BUCKET)/how-it-works/img/ \
		--recursive --exclude "*" --include "*.webp" \
		--content-type "image/webp" \
		--cache-control "public,max-age=31536000,immutable" --region $(AWS_REGION)
	# how-it-works/index.html added 2026-10-22: the plain-English method page, linked from the front
	# page's answer and both footers, so it ships in web-deploy, BEFORE home-deploy publishes the link.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp how-it-works/index.html \
		s3://$(S3_BUCKET)/how-it-works/index.html \
		--content-type "text/html" \
		--cache-control "no-cache" --region $(AWS_REGION)
	# about/ added 2026-10-22: who it is for and why it was built, linked from every top bar and footer, so it
	# ships in web-deploy with its photos, BEFORE home-deploy publishes the front page's founder strip.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp about/index.html \
		s3://$(S3_BUCKET)/about/index.html \
		--content-type "text/html" \
		--cache-control "no-cache" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp about/ s3://$(S3_BUCKET)/about/ --recursive \
		--exclude "*" --include "*.webp" --content-type "image/webp" \
		--cache-control "public, max-age=86400" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp about/ s3://$(S3_BUCKET)/about/ --recursive \
		--exclude "*" --include "*.jpg" --content-type "image/jpeg" \
		--cache-control "public, max-age=86400" --region $(AWS_REGION)
	# js/vendor/ likewise had no target, and this one can break the site rather
	# than merely date it: d3.v7.min.js is in sw.js SHELL_ASSETS and cache.addAll()
	# is ATOMIC, so if it is missing from the origin the service worker fails to
	# install AT ALL, taking offline support for both cities with it. It returns
	# 200 today only because a hand-upload happened to land on 2026-07-30; a
	# fresh bucket would not. Cacheable unlike js/api-base.js above, because the
	# filename is version-pinned and index.html carries an SRI hash for these bytes.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp js/vendor/ \
		s3://$(S3_BUCKET)/js/vendor/ \
		--recursive --content-type "application/javascript" --region $(AWS_REGION)
	# MSYS_NO_PATHCONV=1 ON THE COMMAND, in every target (2026-09-13 audit, I15).
	# Git Bash rewrites any argument that looks like a Unix absolute path, so
	# '/index.html' reaches CloudFront as C:/Program Files/Git/index.html and
	# the whole batch is rejected - AFTER every upload has succeeded, which is
	# the 2026-08-26 incident CLAUDE.md records. Wildcard paths ('/*',
	# '/data/*') are not mangled, so six targets were safe by accident and
	# three (this one, pwa-deploy, meta-deploy) were not. On the command
	# rather than a Makefile-level export because make is not on PATH here
	# and these recipes are run by pasting them into Git Bash.
	MSYS_NO_PATHCONV=1 AWS_PROFILE=$(AWS_PROFILE_NAME) aws cloudfront create-invalidation \
		--distribution-id $(CF_DISTRIBUTION) --paths '/map*' '/privacy*' '/pricing*' '/changes*' '/terms*' '/js/*' '/api/*' '/how-it-works*' '/about*'

.PHONY: fonts-deploy
fonts-deploy:
	# Self-hosted fonts, added 2026-08-05 (see scripts/vendor_fonts.py). These
	# replaced fonts.googleapis.com / fonts.gstatic.com, which transferred every
	# visitor's IP address to Google in the US on each page load.
	#
	# ORDER IS LOAD-BEARING: fonts-deploy runs FIRST in web-deploy-all, ahead of
	# pwa-deploy. /fonts/fonts.css and the two Inter/JetBrains files are in
	# sw.js SHELL_ASSETS, and cache.addAll() is ATOMIC — ship sw.js before the
	# fonts exist at the origin and the service worker fails to install AT ALL,
	# taking offline support with it. Same trap as js/vendor/d3.v7.min.js.
	#
	# The .woff2 files are variable fonts, one per family, and change only when
	# vendor_fonts.py is re-run, so they cache hard. fonts.css references them by
	# fixed name, so it gets a shorter TTL and the deploy invalidates both.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp fonts/ \
		s3://$(S3_BUCKET)/fonts/ \
		--recursive --exclude "*" --include "*.woff2" \
		--content-type "font/woff2" \
		--cache-control "public,max-age=31536000" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp fonts/fonts.css \
		s3://$(S3_BUCKET)/fonts/fonts.css \
		--content-type "text/css" \
		--cache-control "public,max-age=86400" --region $(AWS_REGION)
	# The OFL 1.1 asks every copy of a font to carry its notice and the licence (LICENSING.md, 2026-11-28):
	# the files carry the notice, OFL.txt the licence. tests/test_fonts_licence.py holds this line.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp fonts/OFL.txt \
		s3://$(S3_BUCKET)/fonts/OFL.txt \
		--content-type "text/plain; charset=utf-8" \
		--cache-control "public,max-age=86400" --region $(AWS_REGION)
	MSYS_NO_PATHCONV=1 AWS_PROFILE=$(AWS_PROFILE_NAME) aws cloudfront create-invalidation \
		--distribution-id $(CF_DISTRIBUTION) --paths '/fonts/*'

.PHONY: data-deploy
data-deploy:
	# Added 2026-07-30. Until now nothing under data/ had a target at all —
	# the boundary files and the DEFRA noise PNG were uploaded by hand, which
	# is fine right up until someone deploys sw.js without them. SHELL_ASSETS
	# lists both boundary files and cache.addAll() is ATOMIC: one 404 and the
	# service worker does not install, taking offline support for both cities
	# with it. So this runs BEFORE pwa-deploy in web-deploy-all, never after.
	@echo "Uploading data assets (boundaries + DEFRA noise raster)..."
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/london-boroughs.json \
		s3://$(S3_BUCKET)/data/london-boroughs.json \
		--content-type "application/json" --region $(AWS_REGION)
	# aircraft-quiet-london.json, added 2026-08-06. 35,352 measured postcodes.
	# LOAD-BEARING FOR CORRECTNESS, not just features: index.html reads quiet
	# from this file wherever DEFRA has a measurement, and /v1/score reads the
	# same measurements from DynamoDB. Ship one without the other and the site
	# and the API publish different numbers for the same postcode — the exact
	# divergence closed on 2026-08-03, reopened for 35,352 postcodes by a
	# partial deploy. no-cache for the same reason as borough-extra: a pinned
	# stale copy would serve scores from a retired methodology.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/aircraft-quiet-london.json \
		s3://$(S3_BUCKET)/data/aircraft-quiet-london.json \
		--content-type "application/json" --cache-control "no-cache" --region $(AWS_REGION)
	# aircraft-quiet-regions.json, added 2026-08-12. 7,339 measured postcodes
	# across the other eight cities, from DEFRA's per-airport coverages. Same
	# correctness role as the London file above, and the same ordering hazard in
	# the other direction: this file may only be served once the matching rows
	# exist in the noise-raster table, or the SITE scores those postcodes on
	# DEFRA while /v1/score still answers from geometry — about 2.2 score points
	# apart, measured.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/aircraft-quiet-regions.json \
		s3://$(S3_BUCKET)/data/aircraft-quiet-regions.json \
		--content-type "application/json" --cache-control "no-cache" --region $(AWS_REGION)
	# stations.json, added 2026-09-18: the 1,390 NaPTAN stations that were
	# eleven inline <CITY>_STATIONS constants in index.html, fetched on search
	# intent like the two aircraft-quiet files above and, like them, NOT in
	# sw.js SHELL_ASSETS (cache.addAll is atomic; the panel has a not-loaded
	# state). no-cache for the same reason: a pinned stale copy would list
	# retired stations after a NaPTAN rebuild. Deploy it with index.html - the
	# page fetches it, so a page that expects it and an origin without it is
	# "station list could not be loaded" on every search.
	#
	# ORDER IS LOAD-BEARING: run data-deploy BEFORE web-deploy, never after
	# (corrected 2026-09-19). web-deploy uploads AND invalidates index.html,
	# which carries 5 references to this file and 0 inline _STATIONS arrays -
	# so web-deploy-first leaves a window, between the two invalidations, in
	# which the live page fetches a file the origin does not have. Reversed
	# there is no window at all: the page that is live ignores this file until
	# the new page lands. Same rule as fonts-deploy running first above, one
	# surface along. web-deploy-all follows the same order since 2026-09-25
	# (it listed web-deploy first until then); test_make_runner.py asserts it.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/stations.json \
		s3://$(S3_BUCKET)/data/stations.json \
		--content-type "application/json" --cache-control "no-cache" --region $(AWS_REGION)
	# Air measured nearby (2026-10-19): the front page and both street reports
	# read these two on search, like stations.json, and like it they are NOT in
	# sw.js SHELL_ASSETS. Both are written by blocking --check builders
	# (fetch_breathe_london.py, fetch_aurn.py); no-cache so a monthly
	# Breathe London roll or an AURN year roll reaches visitors at once.
	# Before web-deploy and home-deploy, for the reason given above.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/breathe-london-sensors.json \
		s3://$(S3_BUCKET)/data/breathe-london-sensors.json \
		--content-type "application/json" --cache-control "no-cache" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/aurn-sites.json \
		s3://$(S3_BUCKET)/data/aurn-sites.json \
		--content-type "application/json" --cache-control "no-cache" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/nyc-boroughs.json \
		s3://$(S3_BUCKET)/data/nyc-boroughs.json \
		--content-type "application/json" --region $(AWS_REGION)
	# The Bay Area on the live map (2026-10-05): its 50 city outlines with the
	# /bay-area/ page's facts, and the ZIP table the search reads. Both are
	# written by blocking --check builders, so no-cache, as stations.json is.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/us-bayarea-cities.json \
		s3://$(S3_BUCKET)/data/us-bayarea-cities.json \
		--content-type "application/json" --cache-control "no-cache" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/us-bayarea-zips.json \
		s3://$(S3_BUCKET)/data/us-bayarea-zips.json \
		--content-type "application/json" --cache-control "no-cache" --region $(AWS_REGION)
	# The front page's Bay Area lines (2026-10-07), from the same derivation as the live
	# map block. Deploy with the front page: it fetches this file to draw the Bay Area.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/us-bayarea-routes.json \
		s3://$(S3_BUCKET)/data/us-bayarea-routes.json \
		--content-type "application/json" --cache-control "no-cache" --region $(AWS_REGION)
	# New York's front-page lines (2026-10-07), the same derivation. Before home-deploy too.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/us-nyc-routes.json \
		s3://$(S3_BUCKET)/data/us-nyc-routes.json \
		--content-type "application/json" --cache-control "no-cache" --region $(AWS_REGION)
	# Which routes on the front page's map cross each council area (2026-10-16, audit I-3): read by
	# "avoid aircraft noise" in Find areas; written by scripts/build_area_route_crossings.mjs.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/area-route-crossings.json \
		s3://$(S3_BUCKET)/data/area-route-crossings.json \
		--content-type "application/json" --cache-control "no-cache" --region $(AWS_REGION)
	# New York on the front page (2026-10-06): the borough rows from the score engine and
	# the US noise picture, both written by scripts/build_nyc_front.py.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/us-nyc.json \
		s3://$(S3_BUCKET)/data/us-nyc.json \
		--content-type "application/json" --cache-control "no-cache" --region $(AWS_REGION)
	# The Bay Area's scores on the front page (2026-11-07): one row per city from the score engine, written by
	# scripts/build_bayarea_front.py. Before home-deploy, or the cards open with no score file to read.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/us-bayarea-front.json \
		s3://$(S3_BUCKET)/data/us-bayarea-front.json \
		--content-type "application/json" --cache-control "no-cache" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/aircraft-noise-nyc-laeq.png \
		s3://$(S3_BUCKET)/data/aircraft-noise-nyc-laeq.png \
		--content-type "image/png" --region $(AWS_REGION)
	# Five files the front page's engine and the street report read at run
	# time and nothing else serves: the map and the Bay Area page carry their
	# contents inline, generated. preview-deploy uploaded the first four from
	# 2026-10-03 and its comment said they move here when the page became the
	# front door, which it did on 2026-10-06. covid-understatement.json is the
	# street report's 2021-vs-a-normal-year caveat (scripts/measure_covid_understatement.py).
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/flight-procedures.json \
		s3://$(S3_BUCKET)/data/flight-procedures.json \
		--content-type "application/json" --cache-control "no-cache" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/aircraft-noise-rasters.json \
		s3://$(S3_BUCKET)/data/aircraft-noise-rasters.json \
		--content-type "application/json" --cache-control "no-cache" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/us-bayarea-places.json \
		s3://$(S3_BUCKET)/data/us-bayarea-places.json \
		--content-type "application/json" --cache-control "no-cache" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/us-flight-procedures.json \
		s3://$(S3_BUCKET)/data/us-flight-procedures.json \
		--content-type "application/json" --cache-control "no-cache" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/covid-understatement.json \
		s3://$(S3_BUCKET)/data/covid-understatement.json \
		--content-type "application/json" --cache-control "no-cache" --region $(AWS_REGION)
	# The tiers beneath a Bay Area city (2026-10-05): San Francisco's 41
	# neighbourhoods and the 165 ZIP areas, from scripts/build_bayarea_areas.py.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/us-sf-neighbourhoods.json \
		s3://$(S3_BUCKET)/data/us-sf-neighbourhoods.json \
		--content-type "application/json" --cache-control "no-cache" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/us-bayarea-zip-areas.json \
		s3://$(S3_BUCKET)/data/us-bayarea-zip-areas.json \
		--content-type "application/json" --cache-control "no-cache" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/westmidlands-boroughs.json \
		s3://$(S3_BUCKET)/data/westmidlands-boroughs.json \
		--content-type "application/json" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/westyorkshire-boroughs.json \
		s3://$(S3_BUCKET)/data/westyorkshire-boroughs.json \
		--content-type "application/json" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/southyorkshire-boroughs.json \
		s3://$(S3_BUCKET)/data/southyorkshire-boroughs.json \
		--content-type "application/json" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/merseyside-boroughs.json \
		s3://$(S3_BUCKET)/data/merseyside-boroughs.json \
		--content-type "application/json" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/tyneandwear-boroughs.json \
		s3://$(S3_BUCKET)/data/tyneandwear-boroughs.json \
		--content-type "application/json" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/bristol-boroughs.json \
		s3://$(S3_BUCKET)/data/bristol-boroughs.json \
		--content-type "application/json" --region $(AWS_REGION)
	# leicester + teesside, added 2026-08-11 when both left BACKEND_ONLY_CITIES.
	# Both are in SHELL_ASSETS, so the atomic-addAll note applies to them
	# identically: absent at the origin, the service worker stops installing for
	# EVERY city, not just these two.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/leicester-boroughs.json \
		s3://$(S3_BUCKET)/data/leicester-boroughs.json \
		--content-type "application/json" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/teesside-boroughs.json \
		s3://$(S3_BUCKET)/data/teesside-boroughs.json \
		--content-type "application/json" --region $(AWS_REGION)
	# manchester-boroughs.json, added 2026-08-09 with the third city. In
	# SHELL_ASSETS like the other two, so the atomic-addAll note above applies
	# to it identically: missing here means the service worker stops installing
	# for ALL three cities, not just this one.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/manchester-boroughs.json \
		s3://$(S3_BUCKET)/data/manchester-boroughs.json \
		--content-type "application/json" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/borough-extra.json \
		s3://$(S3_BUCKET)/data/borough-extra.json \
		--content-type "application/json" \
		--cache-control "no-cache" --region $(AWS_REGION)
	# uk-locator.json, added 2026-08-09 with the country tier. Deliberately NOT
	# in sw.js SHELL_ASSETS, unlike the boundary files above: cache.addAll() is
	# atomic, and this is a decoration with a graceful fallback, so precaching
	# it would let a missing decoration stop the service worker installing for
	# every city. It still needs a deploy target, because a 404 here silently
	# removes the coverage inset with only a console.warn.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/uk-locator.json \
		s3://$(S3_BUCKET)/data/uk-locator.json \
		--content-type "application/json" --region $(AWS_REGION)
	# usa-locator.json, added 2026-08-10 so the New York view gets its own
	# silhouette instead of no inset at all. Same not-in-SHELL_ASSETS rule.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/usa-locator.json \
		s3://$(S3_BUCKET)/data/usa-locator.json \
		--content-type "application/json" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/aircraft-noise-london-lden.png \
		s3://$(S3_BUCKET)/data/aircraft-noise-london-lden.png \
		--content-type "image/png" --region $(AWS_REGION)
	# The seven other cities DEFRA Round 4 maps (2026-09-26). Not in sw.js
	# SHELL_ASSETS, like London's: an overlay must never be able to stop the
	# atomic cache.addAll(). Generated by scripts/build_aircraft_rasters.py.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/aircraft-noise-manchester-lden.png \
		s3://$(S3_BUCKET)/data/aircraft-noise-manchester-lden.png \
		--content-type "image/png" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/aircraft-noise-westmidlands-lden.png \
		s3://$(S3_BUCKET)/data/aircraft-noise-westmidlands-lden.png \
		--content-type "image/png" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/aircraft-noise-westyorkshire-lden.png \
		s3://$(S3_BUCKET)/data/aircraft-noise-westyorkshire-lden.png \
		--content-type "image/png" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/aircraft-noise-merseyside-lden.png \
		s3://$(S3_BUCKET)/data/aircraft-noise-merseyside-lden.png \
		--content-type "image/png" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/aircraft-noise-tyneandwear-lden.png \
		s3://$(S3_BUCKET)/data/aircraft-noise-tyneandwear-lden.png \
		--content-type "image/png" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/aircraft-noise-bristol-lden.png \
		s3://$(S3_BUCKET)/data/aircraft-noise-bristol-lden.png \
		--content-type "image/png" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/aircraft-noise-leicester-lden.png \
		s3://$(S3_BUCKET)/data/aircraft-noise-leicester-lden.png \
		--content-type "image/png" --region $(AWS_REGION)
	MSYS_NO_PATHCONV=1 AWS_PROFILE=$(AWS_PROFILE_NAME) aws cloudfront create-invalidation \
		--distribution-id $(CF_DISTRIBUTION) --paths '/data/*'

.PHONY: pwa-deploy
pwa-deploy:
	@echo "Uploading PWA manifest, service worker, icons..."
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp manifest.webmanifest \
		s3://$(S3_BUCKET)/manifest.webmanifest \
		--content-type "application/manifest+json" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp sw.js \
		s3://$(S3_BUCKET)/sw.js \
		--content-type "application/javascript" \
		--cache-control "no-cache, no-store, must-revalidate" \
		--region $(AWS_REGION)
	# By type: the folder held only SVGs until the favicon (2026-10-08) added a PNG touch
	# icon, and one --content-type for the whole folder would serve it as SVG to iOS.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp icons/ \
		s3://$(S3_BUCKET)/icons/ \
		--recursive --exclude "*" --include "*.svg" --content-type "image/svg+xml" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp icons/ \
		s3://$(S3_BUCKET)/icons/ \
		--recursive --exclude "*" --include "*.png" --content-type "image/png" --region $(AWS_REGION)
	MSYS_NO_PATHCONV=1 AWS_PROFILE=$(AWS_PROFILE_NAME) aws cloudfront create-invalidation \
		--distribution-id $(CF_DISTRIBUTION) \
		--paths '/manifest.webmanifest' '/sw.js' '/icons/*'

.PHONY: deeplinks-deploy
deeplinks-deploy:
	@echo "Checking for placeholder values in .well-known/..."
	@if grep -q "TEAMID\|REPLACE:WITH" .well-known/apple-app-site-association .well-known/assetlinks.json; then \
		echo "FAIL: placeholder values still present. Replace TEAMID and SHA-256 fingerprint first."; \
		echo "See mobile/DEEP_LINKING.md for what to fill in."; \
		exit 1; \
	fi
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp .well-known/apple-app-site-association \
		s3://$(S3_BUCKET)/.well-known/apple-app-site-association \
		--content-type "application/json" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp .well-known/assetlinks.json \
		s3://$(S3_BUCKET)/.well-known/assetlinks.json \
		--content-type "application/json" --region $(AWS_REGION)
	MSYS_NO_PATHCONV=1 AWS_PROFILE=$(AWS_PROFILE_NAME) aws cloudfront create-invalidation \
		--distribution-id $(CF_DISTRIBUTION) --paths '/.well-known/*'

.PHONY: demo-deploy
# Added 2026-08-04, closing audit finding 38. Every file below was already
# serving 200 from CloudFront and NONE of them had a deploy command anywhere:
# they got there by hand-upload, so the only record that they exist was the
# live bucket. That is how api/index.html drifted until 2026-08-03, and on
# 2026-08-04 a `make web-deploy-all` would have silently skipped two files
# that had just been edited while still reporting success.
#
# openapi.yaml is the one that matters most: Swagger UI at /score-demo/
# api-docs.html reads it, so a stale copy documents an API that no longer
# exists. Content type must stay application/yaml (matched to what the live
# object already serves) or the browser downloads it instead of rendering.
#
# --cache-control "no-cache" on the three pages and the spec (2026-09-13,
# audit I1). Same defect as web-deploy's pages: no directive at all, so a
# browser applied heuristic freshness and could keep serving a spec whose
# own header records drifting twice in one day. Swagger UI fetches the YAML
# with a plain GET, so it is subject to exactly the same cache as the page.
# The vendored Swagger files below are left bare on purpose: they change
# only on a deliberate vendor refresh, and that is the moment to give the
# filename a version, as js/vendor/d3.v7.min.js has.
demo-deploy: booking-link-check
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp score-demo/index.html \
		s3://$(S3_BUCKET)/score-demo/index.html \
		--content-type "text/html" \
		--cache-control "no-cache" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp score-demo/api-docs.html \
		s3://$(S3_BUCKET)/score-demo/api-docs.html \
		--content-type "text/html" \
		--cache-control "no-cache" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp score-demo/status.html \
		s3://$(S3_BUCKET)/score-demo/status.html \
		--content-type "text/html" \
		--cache-control "no-cache" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp score-demo/openapi.yaml \
		s3://$(S3_BUCKET)/score-demo/openapi.yaml \
		--content-type "application/yaml" \
		--cache-control "no-cache" --region $(AWS_REGION)
	# Vendored Swagger UI. Separate content types, so no --recursive here:
	# one wrong type on the CSS and the reference page renders unstyled.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp score-demo/vendor/swagger-ui.css \
		s3://$(S3_BUCKET)/score-demo/vendor/swagger-ui.css \
		--content-type "text/css" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp score-demo/vendor/swagger-ui-bundle.js \
		s3://$(S3_BUCKET)/score-demo/vendor/swagger-ui-bundle.js \
		--content-type "application/javascript" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp score-demo/vendor/swagger-ui-standalone-preset.js \
		s3://$(S3_BUCKET)/score-demo/vendor/swagger-ui-standalone-preset.js \
		--content-type "application/javascript" --region $(AWS_REGION)
	MSYS_NO_PATHCONV=1 AWS_PROFILE=$(AWS_PROFILE_NAME) aws cloudfront create-invalidation \
		--distribution-id $(CF_DISTRIBUTION) --paths '/score-demo/*'

.PHONY: prototype-deploy
# Underflight Radar. Standalone page, no shared assets, so it deploys alone.
# Also hand-uploaded until now (most recently 2026-08-04, adding the DEFRA
# vintage disclosure to its noise panel).
prototype-deploy:
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp prototype/index.html \
		s3://$(S3_BUCKET)/prototype/index.html \
		--content-type "text/html" \
		--cache-control "no-cache" --region $(AWS_REGION)
	MSYS_NO_PATHCONV=1 AWS_PROFILE=$(AWS_PROFILE_NAME) aws cloudfront create-invalidation \
		--distribution-id $(CF_DISTRIBUTION) --paths '/prototype/*'

.PHONY: meta-deploy
# robots.txt, sitemap.xml and .well-known/security.txt. Low churn, but they
# are the three files most likely to be edited and then forgotten, because
# nothing visibly breaks when they go stale. security.txt in particular
# carries a disclosure address that SECURITY.md is checked against.
# 99 generated borough pages + the /area/ index. Regenerate with
# `python scripts/build_area_pages.py --write` BEFORE deploying - the pages
# carry live scores, so a stale upload publishes numbers the API has moved on
# from. sitemap.xml is written by the same script and ships in meta-deploy.
area-deploy:
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 sync area/ \
		s3://$(S3_BUCKET)/area/ \
		--content-type "text/html" --cache-control "public,max-age=3600" \
		--delete --region $(AWS_REGION)
	# THE INVALIDATION WAS MISSING UNTIL 2026-09-02, and this was the only
	# deploy target without one. Found by deploying: all 100 pages uploaded
	# to S3 and CloudFront went on serving the old copies, so the verified
	# origin still published Rushcliffe at `Quiet skies 10.0/10, Low` - the
	# exact number the C1 fix existed to correct - while every upload
	# reported success.
	#
	# `max-age=3600` above is what makes it silent rather than obvious: the
	# stale window closes by itself within the hour, so a deploy checked
	# immediately looks broken and the same deploy checked later looks fine,
	# which reads as a flaky check rather than a missing step. Same shape as
	# the 2026-08-26 incident recorded in CLAUDE.md - uploads succeed, cache
	# is not cleared, and the deploy looks done.
	MSYS_NO_PATHCONV=1 AWS_PROFILE=$(AWS_PROFILE_NAME) aws cloudfront create-invalidation \
		--distribution-id $(CF_DISTRIBUTION) --paths '/area/*'

meta-deploy:
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp robots.txt \
		s3://$(S3_BUCKET)/robots.txt \
		--content-type "text/plain" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp sitemap.xml \
		s3://$(S3_BUCKET)/sitemap.xml \
		--content-type "application/xml" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp .well-known/security.txt \
		s3://$(S3_BUCKET)/.well-known/security.txt \
		--content-type "text/plain" --region $(AWS_REGION)
	# The link-preview card (og:image / twitter:image in index.html). Both
	# tags pointed at this key from launch while the file did not exist, so
	# every shared link rendered the platform's placeholder (found 2026-09-28).
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp preview.png \
		s3://$(S3_BUCKET)/preview.png \
		--content-type "image/png" --cache-control "public,max-age=86400" --region $(AWS_REGION)
	# The branded not-found page (website audit I15, 2026-10-07). CloudFront serves it for origin
	# 403/404 (scripts/cloudfront_not_found.py), so it must be AT THE ORIGIN before those error
	# responses are applied, or a missing page is reported by fetching a missing page.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp 404.html \
		s3://$(S3_BUCKET)/404.html \
		--content-type "text/html" --cache-control "no-cache" --region $(AWS_REGION)
	# Browsers request /favicon.ico from the root whatever a page declares (2026-10-08);
	# rendered from icons/favicon.svg by scripts/build_favicons.mjs.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp favicon.ico \
		s3://$(S3_BUCKET)/favicon.ico \
		--content-type "image/x-icon" --cache-control "public,max-age=86400" --region $(AWS_REGION)
	# A plain summary of the site and its main pages for language-model tools (llmstxt.org, 2026-11-02).
	# Held to the wording rules like every published page (tests/test_public_wording.py) and to the
	# sitemap and the coverage sentence (tests/test_llms_txt.py).
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp llms.txt \
		s3://$(S3_BUCKET)/llms.txt \
		--content-type "text/plain; charset=utf-8" --cache-control "public,max-age=3600" --region $(AWS_REGION)
	MSYS_NO_PATHCONV=1 AWS_PROFILE=$(AWS_PROFILE_NAME) aws cloudfront create-invalidation \
		--distribution-id $(CF_DISTRIBUTION) \
		--paths '/robots.txt' '/sitemap.xml' '/.well-known/*' '/preview.png' '/404.html' '/favicon.ico' '/llms.txt'

.PHONY: open-data-deploy
open-data-deploy:
	# The borough CSV and the page documenting it (2026-09-28), both written by
	# scripts/build_area_pages.py --write from the same resolve_query() as the
	# area pages. Its own target because area-deploy forces text/html on every
	# file, which would serve the CSV as a web page. Rebuild with the area pages
	# after every vintage roll; --check reds while either is stale.
	# The planes overhead counts under the ODbL (2026-11-25): a derivative of adsb.lol's ODbL tracks, so offered
	# under the same licence. Built here from data/planes/ (not tracked: a binary that moves with every planes roll),
	# deterministic, so the copy uploaded is the one --check proves. Run this target after every planes roll. Built
	# FIRST: if it fails, the page that links it is not uploaded either.
	# The files go up before the page that links them (2026-12-11), so the page never links a name not yet there.
	python scripts/build_planes_open_data.py --write
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp open-data/underflight-boroughs.csv \
		s3://$(S3_BUCKET)/open-data/underflight-boroughs.csv \
		--content-type "text/csv; charset=utf-8" --cache-control "no-cache" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp open-data/underflight-planes-overhead.zip \
		s3://$(S3_BUCKET)/open-data/underflight-planes-overhead.zip \
		--content-type "application/zip" --cache-control "no-cache" --region $(AWS_REGION)
	# OLD-NAME COPIES (the rename, 2026-12-11): the same two files under their names before the rename, so a saved
	# link or a script keeps working until the old address stops forwarding (OLD_HOST_FORWARD_UNTIL, 7 June 2027).
	# tests/test_rename_transition.py reds the day after while these two uploads remain: delete them then, with the
	# sentence on the page (OLD_DOWNLOAD_NAMES in scripts/build_area_pages.py) and the old copies in the bucket.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp open-data/underflight-boroughs.csv \
		s3://$(S3_BUCKET)/open-data/sky-score-boroughs.csv \
		--content-type "text/csv; charset=utf-8" --cache-control "no-cache" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp open-data/underflight-planes-overhead.zip \
		s3://$(S3_BUCKET)/open-data/sky-score-planes-overhead.zip \
		--content-type "application/zip" --cache-control "no-cache" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp open-data/index.html \
		s3://$(S3_BUCKET)/open-data/index.html \
		--content-type "text/html" --cache-control "no-cache" --region $(AWS_REGION)
	MSYS_NO_PATHCONV=1 AWS_PROFILE=$(AWS_PROFILE_NAME) aws cloudfront create-invalidation \
		--distribution-id $(CF_DISTRIBUTION) \
		--paths '/open-data/*'

.PHONY: planes-deploy
planes-deploy:
	# Planes overhead (2026-10-26): one file per postcode district plus
	# airports.json, read by the front page's answer (js/planes.mjs). Built by
	# scripts/build_planes_overhead.py --write into data/planes/, which is
	# GITIGNORED (tens of MB, rebuilt each month from a gitignored file 21 GB of
	# tracks made); its manifest, data/planes-manifest.json, is tracked. So this
	# target refuses to upload unless --check says the files on disk are what the
	# averages build, and the manifest with them. ODbL (adsb.lol): the credits
	# ride in airports.json and on the page. The front page hides the block when
	# a file is missing, so the order against home-deploy only decides when it shows.
	python scripts/build_planes_overhead.py --check
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 sync data/planes/ \
		s3://$(S3_BUCKET)/data/planes/ \
		--content-type "application/json" --cache-control "no-cache" \
		--delete --region $(AWS_REGION)
	MSYS_NO_PATHCONV=1 AWS_PROFILE=$(AWS_PROFILE_NAME) aws cloudfront create-invalidation \
		--distribution-id $(CF_DISTRIBUTION) \
		--paths '/data/planes/*'

# When in the day the planes pass (2026-12-31): one file per busy district plus index.json, read by the viewing-time
# picker (js/planes-hours.mjs) on the front page and the full map. Built by scripts/build_planes_hours.py --write from the
# hourly counts (scripts/adsb_hours.py); GITIGNORED, its manifest tracked, so this refuses to upload anything --check
# does not pass. Run it AFTER planes-deploy, from the same averages, or a day's hours would not add up to its figure, and
# open-data-deploy after it (the ODbL offer carries these figures too). With no file a page shows no picker.
.PHONY: planes-hours-deploy
planes-hours-deploy:
	python scripts/build_planes_hours.py --check --strict
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 sync data/planes-hours/ \
		s3://$(S3_BUCKET)/data/planes-hours/ \
		--content-type "application/json" --cache-control "no-cache" \
		--delete --region $(AWS_REGION)
	MSYS_NO_PATHCONV=1 AWS_PROFILE=$(AWS_PROFILE_NAME) aws cloudfront create-invalidation \
		--distribution-id $(CF_DISTRIBUTION) \
		--paths '/data/planes-hours/*'

# The full map's streets (2026-12-31): ~13,000 small pictures, the place names and the line round what we cover, which
# scripts/build_streets.py draws from Ordnance Survey's open data (OGL v3.0) and our councils' outlines. GITIGNORED, with a
# tracked manifest (data/streets-manifest.json); every kind of file it writes needs its line here (a test holds it). Run it BEFORE
# the web-deploy that ships a map asking for them. The pictures go first, in a folder named for their edition and style,
# so a browser may keep one for a year; index.json, which names the folder, goes last and is never kept. No --delete:
# an open page still asks for the folder it started with, and an old folder costs pennies until it is taken down by hand.
.PHONY: streets-deploy
streets-deploy:
	python scripts/build_streets.py --check --strict
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 sync streets/ s3://$(S3_BUCKET)/streets/ \
		--exclude "*" --include "*.webp" --size-only \
		--content-type "image/webp" --cache-control "public, max-age=31536000, immutable" \
		--only-show-errors --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 sync streets/ s3://$(S3_BUCKET)/streets/ \
		--exclude "*" --include "*/names/*.json" --include "*/covered.json" \
		--content-type "application/json; charset=utf-8" --cache-control "public, max-age=31536000, immutable" \
		--only-show-errors --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp streets/index.json s3://$(S3_BUCKET)/streets/index.json \
		--content-type "application/json; charset=utf-8" --cache-control "no-cache" --region $(AWS_REGION)
	MSYS_NO_PATHCONV=1 AWS_PROFILE=$(AWS_PROFILE_NAME) aws cloudfront create-invalidation \
		--distribution-id $(CF_DISTRIBUTION) --paths "/streets/index.json" \
		--query 'Invalidation.Id' --output text

.PHONY: planes-layer-deploy
planes-layer-deploy:
	# The full map's planes overhead layer (2026-11-02, Bill's pick B2): one picture per city and kind of day
	# plus district lines and index.json, drawn by scripts/build_planes_layer.py from data/planes/. GITIGNORED
	# like those files; its manifest, data/planes-layer-manifest.json, is tracked, so this refuses to upload
	# unless --check --strict says the pictures on disk show what the planes files draw (a missing input fails,
	# never uploads what happens to be on disk). Run after planes-deploy and BEFORE the web-deploy that ships a
	# map reading these pictures (a map going first would ask for files not there yet). ODbL (adsb.lol): the credits ride in
	# index.json and the map legend reads them from there. The map paints nothing for a city it cannot load.
	python scripts/build_planes_layer.py --check --strict
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 sync data/planes-layer/ \
		s3://$(S3_BUCKET)/data/planes-layer/ \
		--exclude "*" --include "*.png" \
		--content-type "image/png" --cache-control "no-cache" \
		--delete --region $(AWS_REGION)
	# The district grids (2026-11-03): the map names the district under a tap from <city>-district-ids.json. The first
	# deploy shipped only the pictures and index.json, so the live card stayed silent (the drift check caught it).
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 sync data/planes-layer/ \
		s3://$(S3_BUCKET)/data/planes-layer/ \
		--exclude "*" --include "*-district-ids.json" \
		--content-type "application/json" --cache-control "no-cache" \
		--delete --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/planes-layer/index.json \
		s3://$(S3_BUCKET)/data/planes-layer/index.json \
		--content-type "application/json" --cache-control "no-cache" --region $(AWS_REGION)
	MSYS_NO_PATHCONV=1 AWS_PROFILE=$(AWS_PROFILE_NAME) aws cloudfront create-invalidation \
		--distribution-id $(CF_DISTRIBUTION) \
		--paths '/data/planes-layer/*'

.PHONY: planes-pages-deploy
planes-pages-deploy:
	# Planes overhead by district (2026-10-28): one static page per postcode
	# district at /planes-overhead/<district>/, their index, and their own
	# sitemap-planes.xml, all written by scripts/build_planes_pages.py from
	# data/planes/. Like planes-deploy it uploads only what --check proves equal
	# to a fresh build (--strict: a missing input FAILS here, where preflight
	# reads INCONCLUSIVE), because the pages are GITIGNORED (this repo is public)
	# and only their manifest is tracked. Run it AFTER planes-deploy, so a page
	# never shows figures the front page's answer does not give, and BEFORE
	# meta-deploy, so robots.txt never names a sitemap that is not there.
	# max-age 3600 and the invalidation, as area-deploy (which once lacked it).
	python scripts/build_planes_pages.py --check --strict
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 sync planes-overhead/ \
		s3://$(S3_BUCKET)/planes-overhead/ \
		--content-type "text/html" --cache-control "public,max-age=3600" \
		--delete --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp sitemap-planes.xml \
		s3://$(S3_BUCKET)/sitemap-planes.xml \
		--content-type "application/xml" --region $(AWS_REGION)
	# The index of which districts have a page and the consultation pack's councils (2026-11-02): the front
	# page's planes answer links only to pages it lists, so it ships with the pages it describes. no-cache, as
	# /data/ is network-first in sw.js.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp data/planes-districts-by-council.json \
		s3://$(S3_BUCKET)/data/planes-districts-by-council.json \
		--content-type "application/json" --cache-control "no-cache" --region $(AWS_REGION)
	MSYS_NO_PATHCONV=1 AWS_PROFILE=$(AWS_PROFILE_NAME) aws cloudfront create-invalidation \
		--distribution-id $(CF_DISTRIBUTION) \
		--paths '/planes-overhead/*' '/sitemap-planes.xml' '/data/planes-districts-by-council.json'

.PHONY: bay-area-deploy
bay-area-deploy:
	# The San Francisco Bay Area flight-path page (2026-10-02) and the BTS
	# noise picture it draws, both written by scripts/build_bay_area_page.py
	# (--check is a blocking preflight stage).
	#
	# PICTURES FIRST, THEN THE PAGE. The noise picture is named after its own
	# content (aircraft-noise-laeq-2022-<hash>.png), so a rebuilt one has a
	# new name and the page that names it must not arrive before it does: the
	# stations.json trap, where the page was live for a window pointing at a
	# file the origin did not have. The content name is also what lets the
	# picture be cached for a day although sw.js serves same-origin images
	# cache-first and never asks again. --check refuses a superseded picture
	# left in the folder, so this uploads exactly the two the page uses:
	# the noise picture and share.png, its link preview
	# (node scripts/render_bay_area_share.mjs).
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp bay-area/ s3://$(S3_BUCKET)/bay-area/ \
		--recursive --exclude "*" --include "*.png" \
		--content-type "image/png" --cache-control "public,max-age=86400" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp bay-area/index.html \
		s3://$(S3_BUCKET)/bay-area/index.html \
		--content-type "text/html" --cache-control "no-cache" --region $(AWS_REGION)
	MSYS_NO_PATHCONV=1 AWS_PROFILE=$(AWS_PROFILE_NAME) aws cloudfront create-invalidation \
		--distribution-id $(CF_DISTRIBUTION) \
		--paths '/bay-area/*'

.PHONY: news-deploy
news-deploy:
	# Underflight news on the website (Bill's pick A, 2026-12-17): /news/<YYYY-MM>/,
	# written by scripts/build_news_pages.py from the issue file its email is
	# sent from (backend/lambdas/news/issues/). Uploads only what --check proves
	# equal to a fresh build. An "unlisted" issue's page asks not to be indexed
	# and nothing links to it; /news/ exists only while an issue is public, and
	# then meta-deploy ships the sitemap that lists it. No --delete: a page taken
	# down is a decision, and its address may already be shared. no-cache, as
	# bay-area/index.html: the drift check holds every page it tracks to a
	# revalidating Cache-Control, so a reworded issue reaches a browser that
	# already has the page (max-age 3600 failed it on the first deploy). HTML
	# only, so sw.js serves it as a navigation, network-first.
	python scripts/build_news_pages.py --check
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 sync news/ \
		s3://$(S3_BUCKET)/news/ --exclude "*" --include "*.html" \
		--content-type "text/html" --cache-control "no-cache" \
		--region $(AWS_REGION)
	MSYS_NO_PATHCONV=1 AWS_PROFILE=$(AWS_PROFILE_NAME) aws cloudfront create-invalidation \
		--distribution-id $(CF_DISTRIBUTION) --paths '/news/*'

.PHONY: home-deploy
home-deploy: booking-link-check
	# THE FRONT PAGE (2026-10-06): home/index.html at the ROOT key, the reports
	# pages at /reports/, the free street report at /reports/street/, and two
	# small pages at /preview/ and /preview/reports/ that send anyone holding
	# the old trial links on to the new addresses. Built as /preview/ from
	# 2026-10-02 (preview-deploy, now gone). Pages no-cache; the sample PDFs
	# for a day. Runs AFTER web-deploy in web-deploy-all: web-deploy moves the
	# map to /map/ and no longer writes the root key, so this is what replaces
	# the old map there, and /map/ exists before this page links to it.
	# The film and still of "One postcode, taken apart" (2026-12-10) go BEFORE the page that names them. The folder is
	# the cache-buster (a new render is v3, never new files under v2), so they cache for a year.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 sync home/one-postcode/ s3://$(S3_BUCKET)/one-postcode/  \
		--exclude "*" --include "*.mp4"  \
		--content-type "video/mp4" --cache-control "public,max-age=31536000,immutable" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 sync home/one-postcode/ s3://$(S3_BUCKET)/one-postcode/  \
		--exclude "*" --include "*.webp"  \
		--content-type "image/webp" --cache-control "public,max-age=31536000,immutable" --region $(AWS_REGION)
	# The short films' posters (2026-12-22), before the page too and cached the same way: a changed one is a new folder, v2.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 sync home/films/ s3://$(S3_BUCKET)/films/  \
		--exclude "*" --include "*.webp"  \
		--content-type "image/webp" --cache-control "public,max-age=31536000,immutable" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp home/index.html \
		s3://$(S3_BUCKET)/index.html \
		--content-type "text/html" --cache-control "no-cache" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 sync home/reports/ s3://$(S3_BUCKET)/reports/  \
		--exclude "*" --include "*.html"  \
		--content-type "text/html" --cache-control "no-cache" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 sync home/reports/ s3://$(S3_BUCKET)/reports/  \
		--exclude "*" --include "*.pdf"  \
		--content-type "application/pdf" --cache-control "public,max-age=86400" --region $(AWS_REGION)
	# The front page's picture of the sample report's first page (2026-11-03, scripts/build_report_still.py), cached
	# like the PDF it is made from.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 sync home/reports/ s3://$(S3_BUCKET)/reports/  \
		--exclude "*" --include "*.webp"  \
		--content-type "image/webp" --cache-control "public,max-age=86400" --region $(AWS_REGION)
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 sync home/moved/preview/ s3://$(S3_BUCKET)/preview/  \
		--exclude "*" --include "*.html"  \
		--content-type "text/html" --cache-control "no-cache" --region $(AWS_REGION)
	# The same four modules web-deploy uploads, to the same keys: this page
	# can go out on its own and must not fetch a module the origin lacks.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 cp js/ \
		s3://$(S3_BUCKET)/js/ \
		--recursive --exclude "*" --include "*.mjs" \
		--content-type "application/javascript" \
		--cache-control "no-cache" --region $(AWS_REGION)
	MSYS_NO_PATHCONV=1 AWS_PROFILE=$(AWS_PROFILE_NAME) aws cloudfront create-invalidation \
		--distribution-id $(CF_DISTRIBUTION) \
		--paths '/' '/index.html' '/reports*' '/preview*' '/js/*'

.PHONY: talks-deploy
talks-deploy:
	# The plain-English write-ups handed out at talks (AI Tinkerers, 2026-09-22)
	# and the index page the end-card QR code points at (/talks/). A live file
	# with no deploy command is how api/index.html once sold the product on
	# retired claims for months (audit finding 38), so this target exists even
	# for a handful of files. Each PDF is rendered from the .html beside it by
	# `node scripts/render_talks_pdfs.mjs` (TAGGED, A4, print media); commit
	# both and deploy both - since 2026-09-25 the .html IS the primary format,
	# because an untagged PDF was the only thing /talks/ offered a screen
	# reader. No --delete: a stale
	# write-up is a judgement, not a sync error. Standalone on purpose: not a
	# product surface, so web-deploy-all does not run it and
	# check_deploy_drift.sh does not compare it.
	AWS_PROFILE=$(AWS_PROFILE_NAME) aws s3 sync talks/ s3://$(S3_BUCKET)/talks/  \
		--exclude "*" --include "*.pdf" --include "*.html"  \
		--cache-control "public,max-age=3600" --region $(AWS_REGION)
	MSYS_NO_PATHCONV=1 AWS_PROFILE=$(AWS_PROFILE_NAME) aws cloudfront create-invalidation \
		--distribution-id $(CF_DISTRIBUTION) --paths '/talks/*'

.PHONY: web-deploy-all
# Order matters: data-deploy before pwa-deploy, because sw.js precaches the
# boundary files and cache.addAll() fails atomically on a missing one. And
# data-deploy before web-deploy: the page fetches data/stations.json, so the
# file must be at the origin before the new page is invalidated (2026-09-25).
#
# demo-deploy, prototype-deploy and meta-deploy joined on 2026-08-04. Before
# that this target covered 4 of the 15 publicly-served surfaces while being
# named "all", which is the shape of every gate failure in this repo: green
# because of what it was not looking at.
web-deploy-all: booking-link-check fonts-deploy data-deploy web-deploy home-deploy pwa-deploy demo-deploy prototype-deploy area-deploy meta-deploy open-data-deploy bay-area-deploy news-deploy
	@echo "Web + front page + data + PWA + demo + prototype + area + meta + open data + Bay Area + news deployed. Skip deeplinks-deploy until placeholders are filled."

# ---------------------------------------------------------------------------
# iOS (Codemagic does the heavy lifting; we just trigger and submit)
# ---------------------------------------------------------------------------

.PHONY: ios-trigger
ios-trigger:
	@echo "Pushing to GitHub. Codemagic will auto-trigger ios-workflow on push to master."
	git push origin master

.PHONY: ios-build-status
ios-build-status:
	@if [ -z "$(CMG_API_TOKEN)" ] || [ -z "$(CMG_APP_ID)" ]; then \
		echo "Set CMG_API_TOKEN + CMG_APP_ID env vars first."; \
		echo "Token: codemagic.io → Teams → User API tokens"; \
		echo "App ID: visible in the URL of your codemagic app page"; \
		exit 1; \
	fi
	curl -s -H "x-auth-token: $(CMG_API_TOKEN)" \
		"https://api.codemagic.io/builds?appId=$(CMG_APP_ID)&limit=5" | \
		jq -r '.builds[] | "\(.startedAt) \(.status) \(.workflowId) \(.buildHash)"'

.PHONY: ios-submit
ios-submit:
	@echo "Submitting latest TestFlight build for App Store review..."
	cd mobile && bundle exec fastlane ios submit_for_review

# ---------------------------------------------------------------------------
# Android (local Studio / gradle build, fastlane upload)
# ---------------------------------------------------------------------------

.PHONY: android-sync
android-sync:
	cd mobile && npm run sync

.PHONY: android-assets
android-assets:
	cd mobile && npm run build:assets

.PHONY: android-build
android-build: android-sync android-assets
	@echo "Building signed AAB via gradle..."
	cd mobile/android && ./gradlew bundleRelease
	@echo ""
	@echo "AAB output: mobile/android/app/build/outputs/bundle/release/app-release.aab"

.PHONY: android-fingerprint
android-fingerprint:
	@if [ -z "$(KEYSTORE_PATH)" ]; then \
		echo "Set KEYSTORE_PATH first, e.g.:"; \
		echo "  make android-fingerprint KEYSTORE_PATH=~/.keystores/sky-score-release.jks"; \
		exit 1; \
	fi
	keytool -list -v -keystore $(KEYSTORE_PATH) -alias sky-score | grep "SHA256:"

.PHONY: android-upload
android-upload:
	@echo "Uploading AAB to Play Console internal track..."
	cd mobile && bundle exec fastlane android deploy_internal

.PHONY: android-promote
android-promote:
	@echo "Promoting internal-track build to production..."
	cd mobile && bundle exec fastlane android promote_to_production

# ---------------------------------------------------------------------------
# Bulk scoring
# ---------------------------------------------------------------------------

# Score a whole book of addresses offline, reusing the live scoring engine.
# Consumes no API quota and needs no API key — it calls resolve_query()
# directly, one layer below HTTP. Reads DynamoDB, so it needs the flightmap
# profile, but it never writes anything.
#
#   make score-book IN=book.csv OUT=scored.csv
#   make score-book IN=book.csv OUT=scored.csv ARGS="--persona family"
#
# See scripts/score_bulk.py for input formats and the --include-terminated flag.
.PHONY: score-book
score-book:
	@test -n "$(IN)" || (echo "Usage: make score-book IN=book.csv OUT=scored.csv"; exit 1)
	@test -n "$(OUT)" || (echo "Usage: make score-book IN=book.csv OUT=scored.csv"; exit 1)
	AWS_PROFILE=flightmap python scripts/score_bulk.py --input "$(IN)" --output "$(OUT)" $(ARGS)

# ---------------------------------------------------------------------------
# Quality
# ---------------------------------------------------------------------------

# Delegates to scripts/preflight.sh so `make preflight`, `npm run preflight`
# and the /preflight skill all run the SAME checks and report the SAME exit
# code. The previous inline version drifted from the skill, omitted the root
# test suite entirely, and blocked on Prettier — which every file in the repo
# fails. `make` is also not installed on every dev machine here, so the shell
# script is the canonical entry point and this is a convenience wrapper.
.PHONY: preflight
preflight:
	sh scripts/preflight.sh

.PHONY: test-pwa
test-pwa:
	@echo "Starting local server on :8765 (background) then running smoke test..."
	@(npx --yes http-server -c-1 -p 8765 . > /tmp/sky-pwa-server.log 2>&1 &)
	@sleep 2
	node tests/pwa-check.mjs
	@-pkill -f "http-server.*8765" 2>/dev/null || true
