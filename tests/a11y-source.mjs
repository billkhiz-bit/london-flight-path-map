/**
 * WCAG 2.1 AA scan of the SOURCE tree, before a deploy.
 *
 * Why this exists
 * ---------------
 * `tests/e2e/accessibility.spec.js` scans `baseURL`, which is CloudFront. It is
 * a good gate and it stays — but it can only ever see DEPLOYED state, so an
 * accessibility regression is uncatchable until it is already in production and
 * in front of users. That is not hypothetical: the locator inset shipped on
 * 2026-08-09 carrying `role="img"` around ten focusable `role="button"` markers,
 * and the only thing that noticed was a red gate the following morning, against
 * live.
 *
 * This is the same move `tests/fonts-selfhosted.mjs` already makes — serve the
 * repo and validate the bytes we are about to ship, rather than the bytes we
 * shipped last time.
 *
 * The two are NOT redundant. This one catches a defect before it deploys; the
 * e2e one catches a bad or partial deploy, and drift between source and origin.
 * Deleting either leaves a real hole.
 *
 * Usage
 * -----
 *     node tests/a11y-source.mjs
 */
import { chromium } from '@playwright/test';
import { stubLiveApi, assertStubFired } from './stub-live-api.mjs';
import AxeBuilder from '@axe-core/playwright';
import { createServer } from 'node:http';
import { readdir, readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { keepPanelOpen } from './panel-fold.mjs';

const ROOT = process.cwd();
// NOT 8123. preflight.sh binds that to a `python -m http.server` for
// smoke-local, and this stage runs inside the same block — sharing the port
// makes this harness die with EADDRINUSE, which reads as an accessibility
// failure and is not one. 8099/8920-8922 are taken by the other harnesses.
const PORT = 8923;
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.json': 'application/json',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

// Mirrors the PAGES list in tests/e2e/accessibility.spec.js. Kept in the same
// order so a diff between the two reads cleanly; if a page is added there and
// not here, this file is scanning less than it claims to.
const PAGES = [
  { path: '/', name: 'consumer app', waitFor: '#app' },
  { path: '/pricing', name: 'pricing' },
  { path: '/privacy', name: 'privacy' },
  { path: '/terms', name: 'terms of use' },
  // The branded not-found page (2026-10-07, audit I15). CloudFront serves it at ANY missing
  // address; here it is fetched by its own name, which is what CloudFront fetches too.
  { path: '/404.html', name: 'not found page' },
  { path: '/open-data/', name: 'open data' },
  { path: '/bay-area/', name: 'Bay Area flight paths' },
  // Underflight news on the website (2026-12-17): the email's look (layout D) as a page, so its contrast is read here.
  { path: '/news/2026-12/', name: 'news, December 2026' },
  // The front page, its reports page and the free street report. Their SOURCE is
  // home/ (live at /, /reports/ and /reports/street/ since 2026-10-06); this
  // gate serves the repo, where / is still index.html, the full map.
  // renderedWhen, not waitFor: waitFor also waits for the live app's locator inset, which this page lacks.
  // Since 2026-10-23 a plain visit opens on the example answer (answered by stubLiveApi), which lands after the
  // map: scanned before it, axe met the page mid-change and flagged a target the settled page passes. So the
  // scan waits for the page a visitor settles on, the example open.
  {
    path: '/home/',
    name: 'front page',
    renderedWhenFn: () => document.querySelector('#map .boro') && document.getElementById('ans-example')?.hidden === false,
  },
  { path: '/home/reports/', name: 'reports' },
  { path: '/home/reports/street/', name: 'free street report' },
  { path: '/how-it-works/', name: 'how it works' },
  { path: '/about/', name: 'about' },
  // Since 2026-11-05 /api/ fills in after load and plays on arriving, so a scan at load meets a page mid-change, as the
  // front page's did. `still` turns the arriving run off and the wait is for the answer: the page a visitor settles on.
  {
    path: '/api/',
    name: 'API landing',
    still: true,
    renderedWhenFn: () => !document.getElementById('try-form')?.hasAttribute('aria-busy') && document.getElementById('dev-run')?.hidden === false,
  },
  {
    path: '/changes',
    name: 'what changed this quarter',
    // WAIT FOR THE TABLE TO EXIST, added 2026-08-23 closing AUDIT §7 item 6.
    //
    // This page builds its entire body from /v1/changes, so a scan that ran
    // before the fetch resolved audited a heading and an empty <tbody> - the
    // same shape that left score-demo/api-docs.html effectively unaudited until
    // its CRITICAL select-name surfaced looking like flake.
    //
    // SETTLED EITHER WAY, not "the API answered". On failure this page writes
    // an apology into #status and leaves #rows empty, so a predicate keyed only
    // on rows would turn an upstream blip into a red blocking gate. This asks
    // whether load() finished, which is the thing the scan actually depends on.
    renderedWhenFn: () =>
      document.querySelectorAll('#rows tr').length > 0 ||
      /Could not load/i.test(document.getElementById('status')?.textContent || ''),
  },
  { path: '/score-demo/', name: 'score demo' },
  {
    path: '/score-demo/api-docs.html',
    name: 'API reference',
    // WAIT FOR SWAGGER TO HAVE PAINTED, added 2026-08-23.
    //
    // Without this the scan raced the spec fetch and usually won in the
    // useless direction: it ran before Swagger had inserted anything, found a
    // near-empty page, and reported OK. This page was effectively unaudited,
    // and the one time it did red - a CRITICAL `select-name` on the server
    // <select> - it looked like flake because three clean re-runs followed.
    //
    // `.opblock` is an INDEPENDENT render signal, deliberately not "every
    // select has an aria-label". Waiting on the thing the fix does would be an
    // expectation read from the code under test, and this gate could then
    // never fail on it.
    renderedWhen: '#swagger-ui .opblock',
    // Swagger UI 5.17.14 renders an operation summary <button> containing the
    // deep-link <button>. Upstream defect, unfixable without patching a
    // vendored bundle the next upgrade would overwrite. Scoped to this ONE rule
    // on this ONE page, exactly as the e2e spec scopes it — lowering the bar
    // globally here would silently un-gate the rule that caught the locator.
    disableRules: ['nested-interactive'],
  },
  {
    path: '/score-demo/status.html',
    name: 'status page',
    // Same race, same page-shape: every endpoint card is written by
    // renderEndpoints(). A probe that fails still produces a card
    // (`ok: false`), so this settles on an outage too rather than hanging.
    renderedWhenFn: () => (document.getElementById('endpointsGrid')?.children.length || 0) > 0,
  },
];

/**
 * Resolve a request path the way the `sky-score-rewrite-index` CloudFront
 * function does, so what is scanned locally is what the origin will serve.
 * An extensionless path tries `<path>.html` first, then `<path>/index.html`.
 */
async function resolve(urlPath) {
  const clean = normalize(decodeURIComponent(urlPath.split('?')[0]));
  const candidates = clean.endsWith('/')
    ? [join(clean, 'index.html')]
    : extname(clean)
      ? [clean]
      : [`${clean}.html`, join(clean, 'index.html')];
  for (const candidate of candidates) {
    const full = join(ROOT, candidate);
    if (!full.startsWith(ROOT)) continue;
    try {
      // Read BEFORE writing any header — see the note in locator-verify.mjs.
      // The other order turns a missing file into ERR_HTTP_HEADERS_SENT, and
      // the harness then exits non-zero for a reason that has nothing to do
      // with accessibility.
      return { body: await readFile(full), ext: extname(full) };
    } catch {
      /* try the next candidate */
    }
  }
  return null;
}

const server = createServer(async (req, res) => {
  const hit = await resolve(req.url);
  if (!hit) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[hit.ext] || 'application/octet-stream' });
  res.end(hit.body);
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

// THREE VIEWPORTS, not one (2026-08-12; landscape added 2026-09-07).
//
// This comment said TWO until 2026-09-11, a month after a third entry was
// added below it for audit I11 - a count in a comment, sitting directly
// above the array that answers it. Count the array.
//
// This scanned 1440x900 only, so nothing inside `@media (max-width:900px)` had
// ever been audited. That is not a hypothetical gap: the mobile legend pill
// paints near-black and its group headings carry an INLINE
// `style="color: var(--dark)"`, giving 1.19:1 - invisible on every phone, and
// live for as long as the layer legends have existed. A desktop-only scan
// reports the page clean because those rules never apply.
//
// 390x844 is a current iPhone; 1440x900 is the desktop the audit already used.
// LANDSCAPE ADDED 2026-09-07 (audit I11): a whole orientation had never been
// scanned by anything measuring colour, and a 1.04:1 control was living there.
const VIEWPORTS = [
  { label: 'desktop', width: 1440, height: 900 },
  { label: 'mobile', width: 390, height: 844 },
  { label: 'mobile landscape', width: 844, height: 390 },
];

// Moderate-impact rules that MUST fail the build.
//
// The filter below keeps `critical|serious`, which is the right default - but
// axe rates these four moderate, so before today they could not fail this gate
// at any viewport no matter how badly they broke. They are structural: a
// missing <main>, a broken heading order or a role applied to the wrong element
// is what a screen-reader user navigates BY.
//
// THIS SET WAS UNREACHABLE FROM THE DAY IT WAS WRITTEN (fixed 2026-08-31,
// audit F34). Widening the IMPACT filter was only half the job: axe never RAN
// these rules, because all four are tagged `best-practice` ONLY and the
// builder asked for `wcag2a|wcag2aa|wcag21a|wcag21aa`. A rule that does not
// run cannot appear in `results.violations`, so `FAIL_MODERATE.has(v.id)` was
// dead code and the gate reported OK on every page. Proven at the taxonomy
// level rather than against today's pages, which is stronger - it shows the
// set could never fire on ANY page:
//
//     node -e "const r=require('axe-core').getRules();
//              console.log(r.find(x=>x.ruleId==='landmark-one-main').tags)"
//     [ 'cat.semantics', 'best-practice' ]
//
// What it was hiding: privacy.html and terms.html - the two LEGAL pages - and
// all 100 pages under area/ shipped with no <main> landmark. Every other
// public page had one, so this was never a house style; it was an unaudited
// gap. `region` additionally requires all content to sit inside SOME landmark,
// which is why the fix wraps rather than merely inserts a tag.
//
// `page-has-heading-one` joined on 2026-09-14 (audit M32). It had been running
// since `best-practice` was added and REPORTING, not blocking - which is how
// the phone landing state shipped with its only <h1> at display:none inside
// the search view, and the gate's 844x390 pass said nothing. A page with no
// heading is the same class of structural gap as a page with no <main>.
// Proven red at the phone viewport on the pre-fix tree before promotion.
const FAIL_MODERATE = new Set([
  'heading-order',
  'landmark-one-main',
  'region',
  'aria-allowed-role',
  'page-has-heading-one',
]);

// ONE HOLDER for what axe runs, hoisted 2026-08-31. This array was written out
// three times - the page loop, the borough-panel scan and the expanded-legend
// scan - so widening it in one place would have left two scans on the old set,
// which is this repo's documented "mirrored code drifts on the NEXT edit".
//
// `best-practice` is here so the four rules above can fire AT ALL. It is not
// here to enlist the ~30 other best-practice rules as blocking - see failing().
// `wcag22aa` joined this list on 2026-09-08 so the WCAG 2.2 rules RUN AT ALL.
// Until then NONE ever had. axe tags `target-size` as `wcag22aa`, so the ten
// 5.2 px locator markers closed that day were never evaluated - the gate did
// not weigh them and pass them. That is the FAIL_MODERATE mechanism documented
// above, one tag along: a rule that does not run cannot fail.
//
// IT JOINED WCAG_TAGS ON 2026-09-09, SO WCAG 2.2 NOW BLOCKS. The two steps were
// kept a day apart on purpose: running the rules first turned "audit the
// product for 2.2" into a MEASUREMENT, and the measurement was 1 rule, 16
// nodes, 1 state - `target-size` on the vendored Swagger UI page and nowhere
// else in 134 scanned page-states. Promoting an unknown backlog to blocking
// would have been the scope change this comment warns against; promoting a
// known and now-empty one is not. The advisory tally that sized it is deleted
// rather than kept - a mechanism whose only job was to answer a question that
// has been answered is the `.layer-transport` dead-rule shape.
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const WCAG_TAGS = new Set(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']);

function failing(results) {
  return results.violations.filter((v) => {
    // The four structural rules block at whatever impact axe assigns them.
    if (FAIL_MODERATE.has(v.id)) return true;
    // Everything else keeps the bar this gate has always held: WCAG rules
    // only, at critical or serious. Adding `best-practice` to AXE_TAGS must
    // not silently promote every other best-practice rule to blocking - that
    // would be a scope change nobody chose, arriving as a side effect of a
    // bug fix, and it would red on rules the project has never agreed to.
    if (!v.tags.some((t) => WCAG_TAGS.has(t))) return false;
    return v.impact === 'critical' || v.impact === 'serious';
  });
}

/**
 * Every role="tablist" must actually have panels. axe cannot see this.
 *
 * `aria-required-children` is satisfied by role="tab" children ALONE, so a
 * tablist whose tabs control nothing passes every rule in the ruleset. That is
 * how `#country-selector` spent months announcing "tab 1 of 2" over a control
 * that re-rendered the whole application, with no arrow keys and no panel any
 * tab could have pointed at. A rule that does not run cannot fail; here the
 * rules ran and had nothing to say, which is the quieter version of the same
 * problem.
 *
 * The invariant is the RELATIONSHIP the role promises: each tab names, through
 * aria-controls, an element that exists and is a tabpanel. Deliberately NOT
 * "#country-selector is a group" - that would mirror the fix, pass forever, and
 * say nothing about the next tablist anyone writes. This holds `.tab-bar` to
 * the same bar, which it already meets.
 *
 * Returned in axe's violation shape so it reports through the one existing
 * path rather than growing a second one.
 */
async function tablistDefects(page) {
  const rows = await page.evaluate(() => {
    const out = [];
    const name = (el) =>
      el.id ? `#${el.id}` : `${el.tagName.toLowerCase()}.${el.className || '(unclassed)'}`;
    for (const list of document.querySelectorAll('[role="tablist"]')) {
      const tabs = [...list.querySelectorAll('[role="tab"]')];
      if (!tabs.length) {
        out.push({ target: name(list), why: 'role="tablist" contains no role="tab"' });
        continue;
      }
      for (const tab of tabs) {
        const id = tab.getAttribute('aria-controls');
        const panel = id && document.getElementById(id);
        const where = `${name(list)} > "${(tab.textContent || '').trim() || 'tab'}"`;
        if (!panel) {
          out.push({
            target: where,
            why: `role="tab" names no panel (aria-controls=${id ? `"${id}", which does not exist` : 'absent'})`,
          });
        } else if (panel.getAttribute('role') !== 'tabpanel') {
          out.push({
            target: where,
            why: `aria-controls points at #${id}, whose role is ${panel.getAttribute('role') || 'unset'}, not tabpanel`,
          });
        }
      }
    }
    return out;
  });
  return rows.map((r) => ({
    id: 'tablist-has-panels',
    impact: 'serious',
    help: r.why,
    tags: ['wcag2a', 'sky-score-custom'],
    nodes: [{ target: [r.target] }],
  }));
}

const browser = await chromium.launch();

// WAIT FOR ANIMATIONS TO FINISH BEFORE SCANNING (2026-08-24).
//
// axe computes colour contrast by compositing what it can see AT THAT INSTANT.
// An element part-way through a fade is measured at its transient opacity, not
// its settled one, and reported as a contrast failure no user will ever meet.
//
// `.first-hint` runs `animation: hint-in 0.4s ease-out` from `opacity: 0`. Its
// panel is `rgba(20, 20, 20, 0.92)` with near-white text - about 15:1 once
// settled. Caught mid-fade it composites against the light page instead, and
// axe reported #e7e6e3 on #cac9c7 at 1.32:1. Across three identical runs the
// ratio came out 2.02, 1.32 and 1.32 - a different answer each time, which is
// the signature of a RACE rather than a defect.
//
// This gate has always been able to lose that race; it simply used to win it.
// Any change that shifts boot timing by a few milliseconds flips it, and the
// failure then points at the innocent change. That is worse than a gate being
// absent, because it accuses.
//
// Infinite animations are excluded deliberately - waiting on one never returns,
// and a spinner is not a state a scan needs to wait out.
async function settleAnimations(page) {
  await page
    .evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((a) => {
            const t = a.effect && a.effect.getTiming();
            return t && t.iterations !== Infinity;
          })
          .map((a) => a.finished.catch(() => {}))
      )
    )
    .catch(() => {
      /* A scan must not be skipped because the settle failed - fall through
         and scan anyway, so this can only ever remove flake, never coverage. */
    });
}

let failed = 0;
const stubHits = [];
for (const viewport of VIEWPORTS) {
  // axe-core/playwright rejects the implicit context browser.newPage() creates.
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
  });
  await keepPanelOpen(context);
  const page = await context.newPage();
  // score-demo/status.html probes the live API on load with the PUBLIC DEMO
  // KEY. Left unstubbed, this gate spent that key's monthly quota on every
  // run: measured 2026-09-11, it was exhausted and the public tester had been
  // returning 429 to real prospects for two days. See tests/stub-live-api.mjs.
  stubHits.push(await stubLiveApi(page));
  console.log(`\n--- ${viewport.label} (${viewport.width}x${viewport.height}) ---`);
  for (const { path, name, waitFor, renderedWhen, renderedWhenFn, disableRules, still } of PAGES) {
  let violations = [];
  let note = '';
  try {
    await page.emulateMedia({ reducedMotion: still ? 'reduce' : null });
    await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: 'domcontentloaded' });
    if (waitFor) {
      await page.waitForSelector(waitFor, { state: 'visible', timeout: 30000 });
      // The locator inset and both selector tiers are rendered by script after
      // #app is revealed. Scanning before they exist would report a clean sweep
      // of markup that is not the markup a user meets — the exact shape of
      // "a gate that inspects one keystroke short of the product".
      await page
        .waitForFunction(() => document.querySelectorAll('#locator-cities .cty').length > 0, null, {
          timeout: 20000,
        })
        .catch(() => {
          note = ' (locator never rendered)';
        });
    }
    if (renderedWhenFn) {
      // A predicate rather than a selector, because "this page has finished
      // rendering" is not always the presence of one element - see the note on
      // /changes above. Not reaching it is a FAILURE, never a quiet pass: a
      // scan of a page that never painted is a scan of nothing.
      try {
        await page.waitForFunction(renderedWhenFn, null, { timeout: 30000 });
      } catch {
        console.log(
          `${path.padEnd(28)} FAIL ${name} — never finished rendering, so nothing ` +
            'meaningful was scanned'
        );
        failed++;
        continue;
      }
    }
    if (renderedWhen) {
      // NOT REACHING THE STATE IS A FAILURE, never a quiet pass. A scan of a
      // page that never rendered is a scan of nothing, and reporting it as OK
      // is exactly how this page went unaudited.
      try {
        await page.waitForSelector(renderedWhen, { state: 'visible', timeout: 30000 });
      } catch {
        console.log(
          `${path.padEnd(28)} FAIL ${name} — never rendered (${renderedWhen}), ` +
            'so nothing was scanned'
        );
        failed++;
        continue;
      }
    }
    let builder = new AxeBuilder({ page }).withTags(AXE_TAGS);
    if (disableRules) builder = builder.disableRules(disableRules);
    await settleAnimations(page);
    const results = await builder.analyze();
    // Concatenated AFTER failing(), not through it: these are already curated,
    // and routing them through the tag/impact filter would need a synthetic tag
    // that lies about where the finding came from.
    violations = failing(results).concat(await tablistDefects(page));
  } catch (e) {
    // A page that cannot be loaded or scanned is a FAILURE, not a skip. A
    // swallowed error here would be a check that cannot go red.
    console.log(`${path.padEnd(28)} ERROR ${e.message.split('\n')[0]}`);
    failed++;
    continue;
  }

  if (violations.length) failed++;
  console.log(
    `${path.padEnd(28)} ${violations.length ? 'FAIL' : 'OK  '} ${name}${note}` +
      (violations.length ? ` — ${violations.length} blocking` : '')
  );
  for (const v of violations) {
    console.log(`    [${v.impact.toUpperCase()}] ${v.id}: ${v.help}`);
    for (const node of v.nodes.slice(0, 3)) {
      console.log(`      - ${node.target.join(' > ')}`);
    }
    if (v.nodes.length > 3) console.log(`      ... and ${v.nodes.length - 3} more`);
  }
  }

  // THE POST-INTERACTION STATE, which had never been scanned at all.
  //
  // Every scan above runs on the landing state. But `updateSidebar()` injects
  // roughly 400 lines - score bars, the tooltip, metric cards, rating badges,
  // the EPC/crime/sold blocks - and that is the bulk of what a user actually
  // reads. A gate that only ever sees the empty shell is inspecting one
  // keystroke short of the product, which is the same criticism this file
  // already makes of scanning before the locator renders.
  try {
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app', { state: 'visible', timeout: 30000 });
    const clicked = await page.evaluate(() => {
      const el = document.querySelector('.borough-list-item, .rank-table tbody tr');
      if (el) el.click();
      return !!el;
    });
    // WAIT FOR THE STATE, NOT THE CLOCK - bounded at 15s.
    //
    // This was a fixed `waitForTimeout(1200)`, justified by the note below
    // that "updateSidebar() runs synchronously on the click". If that were
    // true a slow machine could not affect it - and on 2026-09-03 this stage
    // reported `score rows rendered 0` for this state INSIDE preflight while
    // the same tree passed standalone three times, with every one of the three
    // failing states rendering in under 0.5s when measured on its own. The
    // reasoning was contradicted by the evidence, so the clock goes.
    //
    // `panel-contrast.mjs` was fixed for exactly this on 2026-09-01 and the
    // change was not carried to its sibling - mirror drift, the largest
    // cluster in the 31 Aug audit. Polling is strictly stronger in both
    // directions: a synchronous render satisfies it on the first tick, so
    // nothing gets slower, and a panel that never opens still reds at the
    // bound rather than being waved through by a generous sleep.
    try {
      await page.waitForFunction(
        () =>
          document.querySelectorAll('#sidebar-content .score-breakdown .score-row')
            .length > 0,
        null,
        { timeout: 15000 }
      );
    } catch {
      // Deliberately swallowed: the count is read below and a zero is REPORTED
      // as a failure. Throwing here would lose the diagnostic line.
    }
    // NOT REACHING THE STATE IS A FAILURE, never a quiet pass - the rule the
    // renderedWhen pages above already enforce, applied to the click this
    // state depends on. Until 2026-08-24 a null match simply skipped the
    // click and axe scanned the LANDING state under the "borough selected"
    // label, reporting OK over a panel that never opened. That is live risk,
    // not theory: `.borough-list-item` survives in CSS only - no markup
    // carries it - so the state is reached solely through the `.rank-table`
    // half of the selector, and the day that half stops matching too, this
    // scan silently narrows.
    //
    // `.score-breakdown .score-row` is an INDEPENDENT render signal, the same
    // move the API-reference page makes with `.opblock`: it is what
    // updateSidebar() injects for a user to read, not an attribute an a11y
    // fix would set. updateSidebar() runs synchronously on the click, so rows
    // still absent after the settle mean the panel did not render. Fails LOW
    // only - a row count here would be scheduled staleness.
    const panelRows = clicked
      ? await page.evaluate(
          () => document.querySelectorAll('#sidebar-content .score-breakdown .score-row').length
        )
      : 0;
    if (!clicked || panelRows === 0) {
      console.log(
        `${'/ (borough selected)'.padEnd(28)} FAIL could not reach the rendered detail panel ` +
          `(borough row ${clicked ? 'clicked' : 'NOT FOUND'}, score rows rendered ${panelRows})`
      );
      failed++;
    } else {
      await settleAnimations(page);
      const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
      const v = failing(results);
      if (v.length) failed++;
      console.log(
        `${'/ (borough selected)'.padEnd(28)} ${v.length ? 'FAIL' : 'OK  '} rendered detail panel` +
          (v.length ? ` — ${v.length} blocking` : '')
      );
      for (const item of v) {
        console.log(`    [${item.impact.toUpperCase()}] ${item.id}: ${item.help}`);
        for (const node of item.nodes.slice(0, 3)) {
          console.log(`      - ${node.target.join(' > ')}`);
        }
      }
    }
  } catch (e) {
    console.log(`${'/ (borough selected)'.padEnd(28)} ERROR ${e.message.split('\n')[0]}`);
    failed++;
  }

  // THE COLLAPSED LEGEND, which axe had never been able to see.
  //
  // Audit finding I7. The comment by VIEWPORTS above already described this
  // defect - and the mobile viewport it added still could not catch it,
  // because on a phone the legend ships `aria-expanded="false"` and
  // `.legend-toggle[aria-expanded='false'] ~ *` hides every row. axe does not
  // evaluate hidden elements, so the scan came back clean over markup no
  // check had ever looked at.
  //
  // Measured the day this was added: three group headings rendered
  // var(--dark) #141414 on the near-black pill at 1.00:1 - the SAME COLOUR as
  // their background, invisible on every phone since the layer legends
  // shipped. Adding a viewport is not the same as reaching the state.
  //
  // The layer groups are display:none until their layer paints, so they are
  // revealed here too; a legend section only reachable with live data is
  // still a legend section a user reads.
  try {
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app', { state: 'visible', timeout: 30000 });
    const opened = await page.evaluate(() => {
      const toggle = document.getElementById('legend-toggle');
      if (toggle && toggle.getAttribute('aria-expanded') === 'false') toggle.click();
      let shown = 0;
      let rows = 0;
      for (const id of ['legend-road-group', 'legend-flood-group', 'legend-aq-group']) {
        const group = document.getElementById(id);
        if (group) {
          group.style.display = 'block';
          shown++;
          // AND THE BAND ROWS INSIDE THEM, added 2026-08-23 alongside the
          // change that started hiding a row whose band painted nothing.
          //
          // Without this the scan silently narrows the day that ships. The
          // EXCELLENT air-quality swatch is hidden in all eleven cities we
          // cover - every one is urban and none clears the WHO PM2.5
          // guideline - so axe would never evaluate it, and it would first
          // reach a user on the day coverage takes in a rural borough, never
          // having had its contrast measured. That is how three legend
          // headings shipped at 1.00:1, literally the same colour as their own
          // background, until this file learned to open the collapsed legend.
          //
          // Same principle as the note above: adding a viewport is not the
          // same as reaching a state, and an element only reachable with data
          // we do not hold yet is still an element a user will read.
          for (const row of group.querySelectorAll('[data-band]')) {
            row.style.display = 'flex';
            rows++;
          }
        }
      }
      // AND ANY COLLAPSED DISCLOSURE IN THE LEGEND, added 2026-08-23 with the
      // change that folded the aircraft provenance note into a <details>.
      //
      // Collapsing that paragraph is what took the legend from 711px to 458px
      // and made it fit a phone - but axe does not evaluate the contents of a
      // closed <details>, so without this the fix would have quietly moved a
      // block of text OUT of the audit. That is the same defect this file was
      // extended to fix hours earlier, when the EXCELLENT swatch was hidden in
      // every city and therefore never scanned. Making something smaller must
      // not make it unaudited.
      let disclosures = 0;
      for (const d of document.querySelectorAll('#map-legend details')) {
        d.open = true;
        disclosures++;
      }
      const title = document.getElementById('legend-noise-title');
      // Report what the harness actually REACHED. A scan of a legend that
      // never opened must not be able to pass as a scan of an open one -
      // that is precisely the failure being fixed here.
      return { shown, rows, disclosures, titleVisible: !!(title && title.offsetParent !== null) };
    });
    await page.waitForTimeout(300);
    // The row floor is 10 because that is what the markup declares: 3 road, 3
    // flood, 4 air quality. Any count in an assertion is scheduled staleness,
    // so this one fails LOW only - adding a band raises the count and needs no
    // edit here, while a selector that stops matching drops it and does.
    if (!opened.titleVisible || opened.shown < 3 || opened.rows < 10 || opened.disclosures < 1) {
      console.log(
        `${'/ (legend expanded)'.padEnd(28)} FAIL could not reach the legend ` +
          `(groups shown ${opened.shown}/3, band rows revealed ${opened.rows}, ` +
          `disclosures opened ${opened.disclosures}, heading visible ${opened.titleVisible})`
      );
      failed++;
    } else {
      await settleAnimations(page);
      const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
      const v = failing(results);
      if (v.length) failed++;
      console.log(
        `${'/ (legend expanded)'.padEnd(28)} ${v.length ? 'FAIL' : 'OK  '} all four layer legends` +
          (v.length ? ` — ${v.length} blocking` : '')
      );
      for (const item of v) {
        console.log(`    [${item.impact.toUpperCase()}] ${item.id}: ${item.help}`);
        for (const node of item.nodes.slice(0, 3)) {
          console.log(`      - ${node.target.join(' > ')}`);
        }
      }
    }
  } catch (e) {
    console.log(`${'/ (legend expanded)'.padEnd(28)} ERROR ${e.message.split('\n')[0]}`);
    failed++;
  }

  // THE OPEN MENUS (2026-12-31): the city menu, on every layout that has the picker, and the computer's More. A closed one
  // is out of axe's sight, so its rows were never read.
  for (const [state, press, inside] of [['city menu open', '#city-pick', '.city-menu-item'], ['More open', '.foot-more > summary', '.foot-links a']]) {
    const label = `/ (${state})`.padEnd(28);
    try {
      await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#app', { state: 'visible', timeout: 30000 });
      await page.waitForFunction(() => document.querySelectorAll('.city-menu-item').length > 0, null, { timeout: 20000 });
      const has = await page.locator(press).isVisible();
      const wide = viewport.width > 900 && viewport.height > 500;
      if (!has) {
        // A computer has both; the picker is an upright phone's too. Not there where it should be is a failure.
        const missing = wide || (state === 'city menu open' && viewport.width < 540);
        if (missing) failed++;
        console.log(`${label} ${missing ? 'FAIL the control is not on screen' : 'OK   not on this layout'}`);
        continue;
      }
      await page.click(press);
      await page.waitForSelector(inside, { state: 'visible', timeout: 5000 });
      await settleAnimations(page);
      const v = failing(await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze());
      if (v.length) failed++;
      console.log(`${label} ${v.length ? `FAIL ${v.length} blocking` : 'OK   its rows'}`);
      for (const item of v) {
        console.log(`    [${item.impact.toUpperCase()}] ${item.id}: ${item.help}`);
        for (const node of item.nodes.slice(0, 3)) console.log(`      - ${node.target.join(' > ')}`);
      }
    } catch (e) {
      console.log(`${label} ERROR ${e.message.split('\n')[0]}`);
      failed++;
    }
  }

  await context.close();
}

// ---------------------------------------------------------------------------
// AREA PAGES - all 99 boroughs plus the /area/ index (2026-08-31, audit F35).
//
// These were in NO accessibility gate and no responsive one. That is 100 of
// the site's 109 public URLs, and they are the only ones a search visitor
// lands on COLD - the entire reason the pages exist. Every one shipped without
// a <main> landmark, so a screen-reader user arriving from search got the
// score headline and the 15-row measurement table with no way to jump to
// either. The 9 hand-listed pages above were scanned twice over at two
// viewports while the ungated majority was never opened once.
//
// THE LIST IS DERIVED, NEVER WRITTEN DOWN. A hardcoded roster is a count in an
// assertion, which this repo keeps finding to be scheduled staleness: a
// twelfth city would be generated by build_area_pages.py and silently skipped
// here, and the gate would report the same confident OK on less ground.
//
// ONE VIEWPORT, and that is MEASURED, not assumed. build_area_pages.py emits
// exactly one media query per template and it is `prefers-color-scheme` -
// there is no width breakpoint anywhere in area/ - so a second viewport would
// re-run byte-identical CSS for another ~29s. That reasoning is ASSERTED below
// rather than left in this comment: the day a width breakpoint lands in the
// generator, the justification expires, and the gate must say so instead of
// quietly scanning half of what it claims to.
async function areaPagePaths() {
  const base = join(ROOT, 'area');
  const out = [];
  let cities;
  try {
    cities = await readdir(base, { withFileTypes: true });
  } catch {
    // A MISSING area/ REPORTS, it does not throw. An unhandled rejection at
    // top level kills the harness mid-run and prints a stack trace, which
    // reads as a BROKEN gate rather than a failing one - the exact shape that
    // had responsive.mjs printing FAIL on Node 24 having evaluated zero pages.
    // Returning empty hands the floor below something it can report on.
    return [];
  }
  for (const city of cities) {
    if (!city.isDirectory()) continue;
    for (const borough of await readdir(join(base, city.name), { withFileTypes: true })) {
      if (borough.isDirectory()) out.push(`/area/${city.name}/${borough.name}/`);
    }
  }
  out.sort();
  return ['/area/', ...out];
}

const areaPages = await areaPagePaths();

// FLOOR. A walk that matches nothing must never read as a clean scan - the
// "compared zero and passed" shape this repo has now found in five gates.
// build_area_pages.py --write writes 99 boroughs plus an index.
const AREA_FLOOR = 50;
if (areaPages.length < AREA_FLOOR) {
  console.log(
    `${'area/'.padEnd(28)} FAIL only ${areaPages.length} area page(s) found - ` +
      `build_area_pages.py --write produces 100`
  );
  failed++;
}

// The viewports, tested rather than named. These pages were scanned at one width while the generator emitted no
// width breakpoint (a phone and a desktop then saw the same page); since the phone menu (2026-10-23) it emits
// one, so the scan takes a width on EACH side of every breakpoint it finds, and fails if one is not straddled.
const generator = await readFile(join(ROOT, 'scripts', 'build_area_pages.py'), 'utf8');
const breakpoints = [...generator.matchAll(/@media[^{]*\b(?:min|max)-width:\s*(\d+)px/g)].map((m) => Number(m[1]));
const AREA_VIEWPORTS = breakpoints.length ? [{ width: 1440, height: 900 }, { width: 390, height: 844 }] : [{ width: 1440, height: 900 }];
const unstraddled = breakpoints.filter((px) => !(AREA_VIEWPORTS.some((v) => v.width <= px) && AREA_VIEWPORTS.some((v) => v.width > px)));
if (unstraddled.length) {
  console.log(`${'area/ (viewport policy)'.padEnd(28)} FAIL no scanned width on both sides of ${[...new Set(unstraddled)].join(', ')} px`);
  failed++;
}

for (const viewport of AREA_VIEWPORTS) {
  const context = await browser.newContext({ viewport });
  await keepPanelOpen(context);
  const page = await context.newPage();
  let areaFailed = 0;
  for (const path of areaPages) {
    try {
      await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: 'domcontentloaded' });
      const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
      const v = failing(results);
      if (v.length) {
        areaFailed++;
        failed++;
        console.log(`${path.padEnd(44)} FAIL ${v.length} blocking`);
        for (const item of v.slice(0, 4)) {
          console.log(`    [${item.impact.toUpperCase()}] ${item.id}: ${item.help}`);
        }
      }
    } catch (e) {
      console.log(`${path.padEnd(44)} ERROR ${e.message.split('\n')[0]}`);
      failed++;
    }
  }
  console.log(
    `\n${'area/ (every page)'.padEnd(28)} ${areaFailed || areaPages.length < AREA_FLOOR ? 'FAIL' : 'OK  '} ` +
      `${areaPages.length} pages scanned at ${viewport.width}x${viewport.height}, ${areaFailed} failing`
  );
  await context.close();
}

// PLANES PAGES (2026-10-28): one per postcode district, ~460, written by scripts/build_planes_pages.py. All of them
// at two widths would add minutes for one template, so the scan takes the index and, DERIVED from the pages
// themselves, the first page carrying each thing a page can carry (a second airport's table, the edge note, the
// estimated-position note, the uncounted-flying warning, an airport given one line) plus the biggest. The folder is
// gitignored (built from the gitignored tracks), so a clone without it reports INCONCLUSIVE, never a clean scan.
async function planesPagePaths() {
  const base = join(ROOT, 'planes-overhead');
  let dirs;
  try {
    dirs = await readdir(base, { withFileTypes: true });
  } catch {
    return null;
  }
  const pages = [];
  for (const d of dirs) {
    if (d.isDirectory()) pages.push({ path: `/planes-overhead/${d.name}/`, html: await readFile(join(base, d.name, 'index.html'), 'utf8') });
  }
  pages.sort((a, b) => a.path.localeCompare(b.path));
  const FEATURES = [
    ['two airport tables', (h) => (h.match(/<h2 id="[a-z]{3}">From /g) || []).length >= 2],
    ['the edge note', (h) => h.includes('On an edge:')],
    ['estimated positions', (h) => h.includes('a position ONS estimates')],
    ['uncounted flying', (h) => h.includes('other aircraft pass too')],
    ['an airport in one line', (h) => h.includes('Also counted here:')],
  ];
  const chosen = new Map();
  const absent = [];
  for (const [what, has] of FEATURES) {
    const hit = pages.find((p) => has(p.html));
    if (hit) chosen.set(hit.path, [...(chosen.get(hit.path) || []), what]);
    else absent.push(what);
  }
  if (pages.length) {
    const biggest = pages.reduce((a, b) => (b.html.length > a.html.length ? b : a));
    chosen.set(biggest.path, [...(chosen.get(biggest.path) || []), 'the biggest page']);
    // The row with the most text is the one most likely to push a phone's table sideways (BR1, 28 Oct).
    const rowText = (h) => Math.max(0, ...[...h.matchAll(/<tr>(.*?)<\/tr>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').length));
    const widest = pages.reduce((a, b) => (rowText(b.html) > rowText(a.html) ? b : a));
    chosen.set(widest.path, [...(chosen.get(widest.path) || []), 'the widest table row']);
  }
  // The consultation pack (2026-11-01): its hub (read above as a folder), and the council page with the most text,
  // the most districts to stack on a phone (its table overflowed 19 of 32 pages before it stacked).
  const packBase = join(base, 'heathrow-consultation');
  const pack = [];
  try {
    for (const d of await readdir(packBase, { withFileTypes: true })) {
      if (d.isDirectory()) pack.push({ path: `/planes-overhead/heathrow-consultation/${d.name}/`, html: await readFile(join(packBase, d.name, 'index.html'), 'utf8') });
    }
  } catch {
    // No pack built (no dated consultation link in HAVE_YOUR_SAY): nothing of it to sample.
  }
  if (pack.length) {
    chosen.set('/planes-overhead/heathrow-consultation/', ['the consultation pack hub']);
    const biggestPack = pack.reduce((a, b) => (b.html.length > a.html.length ? b : a));
    chosen.set(biggestPack.path, ['the biggest consultation pack page']);
  }
  return { paths: ['/planes-overhead/', ...chosen.keys()], chosen, absent, total: pages.length + pack.length };
}

const planes = await planesPagePaths();
if (!planes || planes.total === 0) {
  console.log(`INCONCLUSIVE: planes-overhead/ is not built here (gitignored): python scripts/build_planes_pages.py --write`);
} else {
  for (const [path, why] of planes.chosen) console.log(`${'planes sample'.padEnd(28)} ${path} (${why.join(', ')})`);
  if (planes.absent.length) console.log(`${'planes sample'.padEnd(28)} on no page this build: ${planes.absent.join(', ')}`);
  for (const viewport of AREA_VIEWPORTS) {
    const context = await browser.newContext({ viewport });
    await keepPanelOpen(context);
  const page = await context.newPage();
    let planesFailed = 0;
    for (const path of planes.paths) {
      try {
        await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: 'domcontentloaded' });
        const v = failing(await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze());
        if (v.length) {
          planesFailed++;
          failed++;
          console.log(`${path.padEnd(44)} FAIL ${v.length} blocking`);
          for (const item of v.slice(0, 4)) console.log(`    [${item.impact.toUpperCase()}] ${item.id}: ${item.help}`);
        }
        // On a phone the four columns must fit without a sideways scroll (measured, not assumed: 2026-10-28 found
        // every table 40-76 px too wide before the phone rule in build_planes_pages.py).
        if (viewport.width <= 680) {
          const sideways = await page.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth,
            ...[...document.querySelectorAll('.tw')].map((t) => t.scrollWidth - t.clientWidth)));
          if (sideways > 0) {
            planesFailed++;
            failed++;
            console.log(`${path.padEnd(44)} FAIL scrolls ${sideways} px sideways at ${viewport.width} px`);
          }
        }
      } catch (e) {
        console.log(`${path.padEnd(44)} ERROR ${e.message.split('\n')[0]}`);
        failed++;
      }
    }
    console.log(
      `${'planes-overhead/ (sample)'.padEnd(28)} ${planesFailed ? 'FAIL' : 'OK  '} ${planes.paths.length} of ` +
        `${planes.total + 1} pages scanned at ${viewport.width}x${viewport.height}, ${planesFailed} failing`
    );
    await context.close();
  }
}

await browser.close();
server.close();
// The stub cannot tell you it was never used, so ask it. Every viewport loads
// score-demo/status.html, which probes the API on load - so zero interceptions
// means the route predicate stopped matching and this gate has quietly gone
// back to spending the public demo key on every run.
const totalStubbed = stubHits.reduce((n, h) => n + h.count, 0);
if (!assertStubFired({ count: totalStubbed }, 'a11y-source')) failed += 1;

console.log(
  `\nRESULT: ${failed === 0 ? 'PASS' : 'FAIL'} ` +
    `(${PAGES.length} pages x ${VIEWPORTS.length} viewports, plus the post-selection ` +
    `and expanded-legend states, plus ${areaPages.length} area pages)`
);
process.exit(failed === 0 ? 0 : 1);
