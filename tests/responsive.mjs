// Responsive audit of the live site across the viewports real visitors use.
//
// WHY IT CHECKS WHAT IT CHECKS. Horizontal overflow is the failure that matters
// most on a phone and the one least likely to be noticed on a desktop: the page
// still works, it just drifts sideways, and nobody testing at 1440px will ever
// see it. Everything else here is secondary to that.
//
// It runs against the DEPLOYED site rather than a local file, because the whole
// question is what visitors get. That also means a failure can be a deploy
// problem rather than a source problem — check `deployed == source` before
// hunting in index.html.
//
//   node tests/responsive.mjs
//   node tests/responsive.mjs http://localhost:8000   (override the target)

import { chromium } from '@playwright/test';
import { stubLiveApi, assertStubFired } from './stub-live-api.mjs';
import { keepPanelOpen } from './panel-fold.mjs';

const stubHits = [];

const RAW_TARGET = process.argv[2] || 'https://d1oe4ftwutjpf.cloudfront.net/';

// EVERY PUBLIC PAGE, not just the homepage (2026-08-22, audit finding I8).
//
// This file audited ONE url for its whole life. The homepage is the hardest
// page to get right and the obvious thing to check, so the gap never showed -
// but it meant the legal and funnel pages had never been measured at any
// width. BOTH pages carrying a <table> were broken when this was widened:
// privacy.html overflowed 149px at 320, and changes.html scrolled the WINDOW
// 402px sideways at five viewports. A legal notice that drifts off-screen is
// the worst page to have left unchecked.
//
// The base may be CloudFront (which rewrites `/privacy` to `privacy/index.html`)
// or a plain local file server (where only `privacy.html` exists), so each path
// is RESOLVED against the target rather than assumed. A page that resolves to
// neither form is a FAILURE, not a skip - a silently dropped page is how this
// check came to cover one url in the first place.
const BASE = RAW_TARGET.replace(/\/(index\.html)?$/, '');
// SOURCE or LIVE (2026-10-06). The repo and the site disagree at the root since
// the front page took / and the full map moved to /map/: in the repo the map is
// index.html and the front page is home/. A page whose live address differs
// carries `live`, the slug to resolve against the site; `slug` stays the repo's.
const LIVE = !/^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(BASE);
const slugOf = (meta) => (LIVE && meta.live) || meta.slug;

const PAGES = [
  { name: 'consumer app', slug: 'index', live: 'map/index', full: true, settle: 2500 },
  // THE SAME PAGE WITH ITS LEGEND OPEN, added 2026-08-23.
  //
  // Every entry here is audited in its LANDING state, and on a phone the map
  // legend ships collapsed - so the audit could not see the defect the
  // clipped-above detector was written for. Proven: removing the legend's
  // max-height cap, which is what stops it rendering from y=-374 at 320x568,
  // left this file reporting all 45 combinations clean.
  //
  // That is the same trap the a11y scan fell into with this exact element, and
  // the lesson is the same one: adding a viewport is not the same as reaching
  // the state. A gate that only ever sees the closed form of a disclosure is
  // inspecting one tap short of the product.
  {
    name: 'consumer app, legend open',
    slug: 'index',
    live: 'map/index',
    full: true,
    settle: 2500,
    prepare: 'legend',
  },
  // THE SAME PAGE WITH A BOROUGH SELECTED, added 2026-08-31 (audit D2).
  //
  // Same lesson as the legend entry above, one state further on. Every entry
  // was audited before a result exists, and the result card is where the
  // dismiss control lives - so the audit could not see that `.result-close`
  // was 20% hit-testable at EVERY width <=900px, with elementFromPoint at its
  // centre returning the sticky search card and a real click failing to
  // dismiss. The COVERED detector was already written and simply never
  // reached the state that needed it.
  {
    name: 'consumer app, borough selected',
    slug: 'index',
    live: 'map/index',
    full: true,
    settle: 2500,
    prepare: 'result',
  },
  // THE SAME PAGE WITH THE LAYERS POPOVER OPEN, added 2026-09-13 (audit I1).
  //
  // Third time the same lesson: the COVERED detector existed and had never
  // seen this state, so a popover that opened INTO the sheet-footer's links
  // on every landscape phone - tapping "Flight paths" navigated to /privacy -
  // sat green through every run. Only where the trigger EXISTS: the popover
  // is served at `(max-width: 480px), (max-width: 900px) and (max-height:
  // 500px)` - portrait phones and landscape phones - and the toggles are an
  // inline strip everywhere else, so `where` mirrors that rule rather than
  // a width alone (768x1024 and 900x800 have no trigger to open).
  {
    name: 'consumer app, layers open',
    slug: 'index',
    live: 'map/index',
    full: true,
    settle: 2500,
    prepare: 'layers',
    where: (v) => v.w <= 480 || (v.w <= 900 && v.h <= 500),
  },
  // THE SAME PAGE WITH THE RANKING VIEW OPEN, added 2026-09-14 (audit M33).
  //
  // Fourth time. The neighbourhood ranking table overflowed its gutter by
  // 1px at 320x568 with no x-scroller, and no state here had ever opened the
  // ranking - so the overflow detector, which caught changes.html's 402px
  // and privacy.html's 149px on tables it COULD see, never saw this one.
  {
    name: 'consumer app, ranking open',
    slug: 'index',
    live: 'map/index',
    full: true,
    settle: 2500,
    prepare: 'ranking',
  },
  { name: 'pricing', slug: 'pricing' },
  { name: 'privacy', slug: 'privacy' },
  { name: 'terms of use', slug: 'terms' },
  // Live, '/404' is a missing address (the page with status 404, so not res.ok) and
  // resolvePage falls through to '/404.html', the object itself: the same page either way.
  { name: 'not found page', slug: '404' },
  { name: 'open data', slug: 'open-data/index' },
  { name: 'Bay Area flight paths', slug: 'bay-area/index' },
  // Underflight news on the website (2026-12-17), built by scripts/build_news_pages.py; unlisted until Bill says.
  { name: 'news, December 2026', slug: 'news/2026-12/index' },
  // The front page, its reports page and the free street report: home/ in the
  // repo, /, /reports/ and /reports/street/ on the site (2026-10-06).
  // EVERY VIEWPORT for the front page since 2026-10-07. On a wide screen it opens
  // as Bill's "ask first" question centred over the map (2026-10-05), covering
  // council areas BY DESIGN, and until that backdrop went INERT (7 Oct: no
  // pointer, no focus) the COVERED detector read those areas as 30 controls under
  // the panel (tried 2026-10-06), so the page was audited at the narrow end only.
  // Inert elements are exempt here, so the wide layout is audited like any other.
  // tests/front-page.mjs still drives the intro and asserts the backdrop takes nothing.
  { name: 'front page', slug: 'home/index', live: 'index', settle: 2500, full: true },
  { name: 'reports', slug: 'home/reports/index', live: 'reports/index' },
  { name: 'how it works', slug: 'how-it-works/index' },
  { name: 'about', slug: 'about/index' },
  { name: 'free street report', slug: 'home/reports/street/index', live: 'reports/street/index' },
  { name: 'what changed', slug: 'changes', settle: 2500 },
  { name: 'API landing', slug: 'api/index' },
  { name: 'score demo', slug: 'score-demo/index' },
  { name: 'status page', slug: 'score-demo/status' },
];

async function resolvePage(slug) {
  const bare = slug.replace(/\/?index$/, '');
  const candidates = slug.endsWith('index')
    ? [`${bare}/`, `${bare}/index.html`]
    : [`/${slug}`, `/${slug}.html`];
  for (const c of candidates) {
    const url = BASE + (c.startsWith('/') ? c : `/${c}`);
    try {
      const res = await fetch(url, { redirect: 'follow' });
      // DRAIN THE BODY. This probe only reads res.ok, so before Node 24 the
      // undrained body was merely wasteful; on Node 24.19 it is FATAL. undici
      // leaves the parser paused waiting for a body nobody consumes, and when
      // the socket ends it trips `assert(!this.paused)` and kills the process
      // - inside node:internal, with zero viewports evaluated, so the stage
      // reads as a responsive FAILURE when nothing about any page was checked.
      // `responsive, live` passed throughout, on the same script and the same
      // Node, which is what localised it to this call rather than the audit.
      await res.body?.cancel();
      if (res.ok) return url;
    } catch {
      /* try the next form */
    }
  }
  return null;
}

// Breakpoints chosen from what the codebase already commits to: index.html
// switches to the desktop two-column grid at 901px, and the prototype declares
// breaks at 768 and 480. 320 is the narrowest phone still in meaningful use.
const VIEWPORTS = [
  { w: 320, h: 568, name: 'iPhone SE (smallest in use)' },
  { w: 375, h: 667, name: 'iPhone 8 / SE2' },
  { w: 390, h: 844, name: 'iPhone 14' },
  { w: 414, h: 896, name: 'iPhone 11 Pro Max' },
  { w: 480, h: 800, name: 'prototype breakpoint' },
  { w: 768, h: 1024, name: 'iPad portrait' },
  { w: 900, h: 800, name: 'just below desktop grid' },
  { w: 901, h: 800, name: 'just above desktop grid' },
  { w: 1280, h: 800, name: 'laptop' },
  { w: 1920, h: 1080, name: 'desktop' },
  // LANDSCAPE, added 2026-08-31 (audit D3). Every viewport above is portrait or
  // desktop, so a whole orientation was unaudited - and this app's mobile rules
  // have now been keyed on WIDTH while the failing dimension was HEIGHT three
  // separate times (the sheet peek, the layers popover, and the legend's expand
  // chip). A phone rotated is not a narrower desktop: it is 390px of height
  // with a sticky search card taking 84 of them.
  //
  // Measured before the fix at 844x390: the legend showed 58px of 395px of
  // content with its expand chip `display: none`, because that chip was gated
  // on `max-width: 480px`. At 568x320 it showed 26px - 93% hidden.
  { w: 844, h: 390, name: 'iPhone 14 landscape' },
  { w: 568, h: 320, name: 'iPhone SE landscape' },
  // Wide but short (audit 2026-10-16 I-5): above 900 px it took the desktop layout, whose chrome then piled
  // onto a 412 px map; the phone layout applies below 500 px of height now.
  { w: 915, h: 412, name: 'phone on its side, wide' },
];

// The homepage gets all ten. The static pages get the narrow end only: they
// carry no responsive JavaScript, overflow is a pure CSS question, and the
// phone widths are where it bites. Eight more pages x ten viewports would
// roughly quadruple a blocking stage to re-measure widths that cannot differ.
const NARROW = VIEWPORTS.filter((v) => v.w <= 480);

const results = [];
// Declared BEFORE the page loop, not beside the summary loop below, because
// the PREP-FAIL branch inside the loop counts into it too. Declared late, a
// prep failure died on the TDZ ReferenceError instead of reporting - so the
// one path that admits "this run scanned less than it claims" was the one
// path that crashed the audit rather than failing it.
let failures = 0;

const browser = await chromium.launch();

const unresolved = [];
for (const meta of PAGES) {
  const url = await resolvePage(slugOf(meta));
  if (!url) {
    unresolved.push(meta);
    continue;
  }
  // `where` narrows a full-viewport entry to the viewports where its state
  // exists at all (the layers popover has a trigger on phones only).
  for (const vp of (meta.full ? VIEWPORTS : NARROW).filter((v) => !meta.where || meta.where(v))) {
  const page = await browser.newPage({ viewport: { width: vp.w, height: vp.h } });
  await keepPanelOpen(page);
  // score-demo/status.html probes the live API on load with the PUBLIC
  // DEMO KEY printed in its own source. Unstubbed, this gate spent that
  // quota every run; it was exhausted 2026-09-11 and the public tester
  // had been 429ing real prospects. See tests/stub-live-api.mjs.
  stubHits.push(await stubLiveApi(page));
  const consoleErrors = [];
  page.on('pageerror', (e) => consoleErrors.push(e.message));

  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 });
  } catch {
    // networkidle can never settle on a page with polling or long-lived
    // connections. Fall back rather than reporting a layout failure for what is
    // really a loading-strategy mismatch.
    //
    // The fallback retries a CONNECTION failure, and only that (2026-10-16): the
    // local python http.server queues few connections, and twice in one evening a
    // preflight on a busy machine got "interrupted by another navigation to
    // chrome-error://chromewebdata/" - the server did not answer, nothing about the
    // page. A layout fault never reaches here; anything else still throws at once.
    for (let attempt = 1; ; attempt++) {
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
        break;
      } catch (e) {
        const connection = /chrome-error|ERR_CONNECTION|ERR_EMPTY_RESPONSE/.test(String(e && e.message));
        if (!connection || attempt >= 3) throw e;
        await page.waitForTimeout(1500 * attempt);
      }
    }
  }
  await page.waitForTimeout(meta.settle ?? 600);

  if (meta.prepare === 'result') {
    // Select a borough the way a user does, and REPORT rather than assume:
    // a run that could not reach the state is a scan of the landing page
    // wearing another name.
    const reached = await page.evaluate(() => {
      const path = document.querySelector('path.borough');
      if (path) path.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      return Boolean(path);
    });
    await page.waitForTimeout(1800);
    const rendered = await page.evaluate(
      () => document.querySelectorAll('#sidebar-content .score-breakdown .score-row').length
    );
    if (!reached || rendered === 0) {
      console.log(
        `PREP-FAIL ${String(vp.w).padStart(4)}x${String(vp.h).padEnd(5)} could not reach the ` +
          `borough-selected state (path ${reached}, score rows ${rendered})`
      );
      failures += 1;
      await page.close();
      continue;
    }
  }

  if (meta.prepare === 'layers') {
    // Open the popover the way a thumb does, and REPORT a state not reached.
    const reached = await page.evaluate(() => {
      const t = document.getElementById('layers-trigger');
      if (!t || t.getBoundingClientRect().height === 0) return { trigger: false, open: false, toggles: 0 };
      t.click();
      const open = t.getAttribute('aria-expanded') === 'true';
      const toggles = [...document.querySelectorAll('#layer-toggles .layer-toggle')]
        .filter((b) => b.getBoundingClientRect().height > 0).length;
      return { trigger: true, open, toggles };
    });
    await page.waitForTimeout(600);
    if (!reached.trigger || !reached.open || reached.toggles === 0) {
      console.log(
        `PREP-FAIL ${String(vp.w).padStart(4)}x${String(vp.h).padEnd(5)} could not reach the ` +
          `layers-open state (trigger ${reached.trigger}, open ${reached.open}, toggles ${reached.toggles})`
      );
      failures += 1;
      await page.close();
      continue;
    }
  }

  if (meta.prepare === 'ranking') {
    // Reach the ranking the way the layout offers it: the mobile nav's
    // Rankings tab where the tabbed layout renders one, the sidebar tab
    // otherwise. REPORTED if neither produced rows, so a run that could not
    // get there does not pass as a scan of the landing state.
    const reached = await page.evaluate(() => {
      const nav = document.querySelector('.mobile-nav-btn[data-mview="ranking"]');
      const tab = document.getElementById('tab-btn-ranking');
      const viaNav = Boolean(nav) && nav.getBoundingClientRect().height > 0;
      (viaNav ? nav : tab)?.click();
      return { via: viaNav ? 'mobile-nav' : tab ? 'sidebar-tab' : 'none' };
    });
    await page.waitForTimeout(1200);
    const rows = await page.evaluate(
      () => [...document.querySelectorAll('.rank-table tbody tr')].filter((r) => r.getBoundingClientRect().height > 0).length
    );
    if (reached.via === 'none' || rows === 0) {
      console.log(
        `PREP-FAIL ${String(vp.w).padStart(4)}x${String(vp.h).padEnd(5)} could not reach the ` +
          `ranking-open state (via ${reached.via}, visible rows ${rows})`
      );
      failures += 1;
      await page.close();
      continue;
    }
    // A TABLE MUST RESPECT ITS GUTTER. The detectors below ask whether the
    // document scrolls and whether a control is past the viewport with no
    // scrollable ancestor - and this table's rows are controls INSIDE the
    // scrolling sidebar, so a table 29px wider than its box was exempt: the
    // whole content pane slid sideways instead and the gate read clean. The
    // rule this file already states - a table may be wider only inside its
    // own overflow-x: auto box - is asserted here directly, for every
    // rendered table in the state. Proven red on the pre-fix tree at 320x568.
    const tables = await page.evaluate(() =>
      [...document.querySelectorAll('table')]
        .filter((t) => t.getBoundingClientRect().height > 0)
        .map((t) => {
          const box = t.parentElement;
          const cs = getComputedStyle(box);
          return {
            table: '#' + (t.closest('[id]')?.id || '?'),
            width: Math.round(t.getBoundingClientRect().width),
            boxWidth: box.clientWidth,
            scroller: /auto|scroll/.test(cs.overflowX),
          };
        })
        .filter((t) => t.width > t.boxWidth && !t.scroller)
    );
    for (const t of tables) {
      console.log(
        `FAIL ${String(vp.w).padStart(4)}x${String(vp.h).padEnd(5)} table in ${t.table} is ` +
          `${t.width}px wide in a ${t.boxWidth}px box with no overflow-x scroller - it is ` +
          `pushing whatever ancestor scrolls, and sitting in the gutter`
      );
      failures += 1;
    }
  }

  if (meta.prepare === 'legend') {
    // Turn on the three borough fill layers and open the legend, the way a
    // user does. Reported rather than assumed: if the controls are not there,
    // the run is a scan of the landing state wearing another name, and saying
    // so is cheaper than discovering it later.
    const reached = await page.evaluate(() => {
      let toggled = 0;
      for (const k of ['defra-road', 'flood', 'air-quality']) {
        const b = document.querySelector(`[data-layer="${k}"]`);
        if (b) {
          b.click();
          toggled += 1;
        }
      }
      const t = document.getElementById('legend-toggle');
      // Desktop has no toggle - the legend is always open there - so `opened`
      // is only meaningful when the control exists.
      const needsToggle = Boolean(t) && getComputedStyle(t).display !== 'none';
      if (needsToggle && t.getAttribute('aria-expanded') === 'false') t.click();
      const legend = document.getElementById('map-legend');
      return {
        toggled,
        opened: !needsToggle || t.getAttribute('aria-expanded') === 'true',
        legendHeight: legend ? Math.round(legend.getBoundingClientRect().height) : 0,
      };
    });
    await page.waitForTimeout(500);
    // THE HEIGHT FLOOR IS UNIFORM AGAIN (2026-09-01, audit D3).
    //
    // 40px proves the legend actually rendered, rather than the run being a
    // scan of the landing state wearing another name.
    //
    // It briefly dropped to 8px below 380px of viewport height, to mirror a
    // CSS rule that let the legend yield to the city chips there. That rule is
    // gone: the cap is now derived from the band between the search card and
    // the legend's own bottom edge, which is 48px at 568x320 - so the legend
    // clears the chips by construction and still clears 40px. A harness
    // carve-out that mirrors a design constant should die with it, or it
    // silently keeps accepting a legend that has collapsed again.
    const legendFloor = 40;
    if (reached.toggled < 3 || !reached.opened || reached.legendHeight < legendFloor) {
      console.log(
        `PREP-FAIL ${String(vp.w).padStart(4)}x${String(vp.h).padEnd(5)} could not reach the ` +
          `legend-open state (layers ${reached.toggled}/3, opened ${reached.opened}, ` +
          `legend ${reached.legendHeight}px, floor ${legendFloor})`
      );
      failures += 1;
      await page.close();
      continue;
    }
  }

  const audit = await page.evaluate(() => {
    const doc = document.documentElement;
    const overflowBy = doc.scrollWidth - doc.clientWidth;

    // Name the specific offenders. "The page overflows" is not actionable;
    // "this element is 40px wider than the viewport" is.
    const wide = [];
    for (const node of document.querySelectorAll('body *')) {
      const r = node.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const style = getComputedStyle(node);
      if (style.position === 'fixed' || style.visibility === 'hidden') continue;
      if (r.right > doc.clientWidth + 1 || r.left < -1) {
        wide.push({
          tag: node.tagName.toLowerCase(),
          cls: (node.className || '').toString().slice(0, 40),
          right: Math.round(r.right),
          left: Math.round(r.left),
        });
      }
    }

    // UNREACHABLE CONTROLS. Added 2026-08-11, and the reason is that this file
    // computed `wide` above and only ever PRINTED it when the page itself
    // scrolled sideways — so anything clipped by an `overflow: hidden` ancestor
    // was invisible to the audit by construction.
    //
    // That is not hypothetical. The city switcher grew from three chips to
    // eight and became a 453px row inside the map container, which hides its
    // overflow. The page never scrolled, this audit read "ok" at all ten
    // viewports, and three of eight UK cities could not be tapped at 320px.
    //
    // A control past the edge is only a DEFECT if nothing can bring it back.
    // A horizontal scroll strip legitimately parks its later items off-screen,
    // so walk up for an ancestor that actually scrolls on x. That distinction
    // is what keeps this check honest in both directions: it fails on the bug
    // it was written for, and passes the scroll strip that fixed it.
    const scrollableOnX = (node) => {
      for (let el = node.parentElement; el && el !== document.body; el = el.parentElement) {
        const s = getComputedStyle(el);
        if (
          (s.overflowX === 'auto' || s.overflowX === 'scroll') &&
          el.scrollWidth > el.clientWidth + 1
        ) {
          return true;
        }
      }
      return false;
    };

    const unreachable = [];
    for (const node of document.querySelectorAll(
      'button, a[href], input, select, [role="button"]'
    )) {
      const r = node.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const s = getComputedStyle(node);
      if (s.visibility === 'hidden' || s.display === 'none') continue;
      if (r.right <= doc.clientWidth + 1 && r.left >= -1) continue;
      if (scrollableOnX(node)) continue;
      unreachable.push({
        tag: node.tagName.toLowerCase(),
        cls: (node.className || '').toString().slice(0, 34),
        text: (node.textContent || '').trim().slice(0, 24),
        left: Math.round(r.left),
        right: Math.round(r.right),
      });
    }

    // Tap targets. WCAG 2.5.8 asks for 24x24 CSS px minimum; below that a
    // control is genuinely hard to hit on a touchscreen.
    //
    // THE INLINE EXCEPTION IS APPLIED, and applying it is the difference
    // between a useful check and one nobody reads. WCAG 2.5.8 exempts a target
    // that is "in a sentence or its size is otherwise constrained by the
    // line-height of non-target text" — footer links, links inside a paragraph.
    // Without this the audit reported eleven exempt links beside one real
    // defect, and a list that is mostly noise trains you to skim past the item
    // that matters.
    const isInlineInText = (node) => {
      if (node.tagName !== 'A') return false;
      if (getComputedStyle(node).display !== 'inline') return false;
      // A link with non-link text beside it is in prose; one sitting alone in
      // its parent is a standalone control that merely looks inline.
      const parentText = (node.parentElement?.textContent || '').trim();
      const ownText = (node.textContent || '').trim();
      return parentText.length > ownText.length;
    };

    const small = [];
    for (const node of document.querySelectorAll('button, a, input, select, [role="button"]')) {
      const r = node.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (isInlineInText(node)) continue;
      if (r.width < 24 || r.height < 24) {
        small.push({
          tag: node.tagName.toLowerCase(),
          text: (node.textContent || '').trim().slice(0, 24),
          size: `${Math.round(r.width)}x${Math.round(r.height)}`,
        });
      }
    }

    // COVERED CONTROLS. Added 2026-08-23, and it is a THIRD way for a control
    // to be untappable that neither check above can see.
    //
    // `overflowBy` catches a page wider than the viewport. `unreachable`
    // catches a control past the horizontal edge with nothing to scroll it
    // back. Both are about POSITION. A control can also sit squarely inside
    // the viewport, at a sensible position, with another element painted on
    // top of it - and every check here reported ok.
    //
    // Measured that day on the consumer app at 320, 375, 390 and 414: the
    // first-run hint spanned y 24-84 across the full width, over a top band
    // that is entirely navigation - the map title (y 36-59), the country tabs
    // (y 70-94) and the top zoom button (y 8-52). Three controls covered at
    // every phone size, for as long as the hint had existed.
    //
    // elementFromPoint at the control's centre is the question a finger asks.
    // `contains` in both directions, because the topmost node is usually a
    // <span> inside the button, and occasionally an ancestor.
    // PARKED OUTSIDE ITS OWN SCROLLER is a scroll case, not an occlusion case.
    //
    // The city chips live in a horizontal strip. A chip scrolled past the
    // strip's edge still has a bounding rect at that position, so
    // elementFromPoint at its centre correctly returns whatever IS painted
    // there - the zoom-reset button, as it happens. Reporting that as "covered"
    // would be the audit failing on the scroll strip that FIXED the 2026-08-11
    // untappable-chips defect, which is the same mistake `unreachable` above
    // already avoids by walking up for a scrollable ancestor.
    const parkedOutsideScroller = (node, r) => {
      for (let el = node.parentElement; el && el !== document.body; el = el.parentElement) {
        const s = getComputedStyle(el);
        const scrollsX =
          (s.overflowX === 'auto' || s.overflowX === 'scroll') &&
          el.scrollWidth > el.clientWidth + 1;
        const scrollsY =
          (s.overflowY === 'auto' || s.overflowY === 'scroll') &&
          el.scrollHeight > el.clientHeight + 1;
        if (!scrollsX && !scrollsY) continue;
        const b = el.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        if (cx < b.left - 1 || cx > b.right + 1 || cy < b.top - 1 || cy > b.bottom + 1) {
          return true;
        }
      }
      return false;
    };

    const covered = [];
    for (const node of document.querySelectorAll(
      'button, a[href], input, select, [role="button"]'
    )) {
      const r = node.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const s = getComputedStyle(node);
      if (s.visibility === 'hidden' || s.display === 'none') continue;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      // Only judge what is actually on screen; off-screen is the other check's
      // business, and judging it here would double-report the same defect.
      if (cx < 0 || cy < 0 || cx > doc.clientWidth || cy > window.innerHeight) continue;
      if (parkedOutsideScroller(node, r)) continue;
      // INERT IS NOT A CONTROL RIGHT NOW (2026-08-31, audit D6).
      //
      // A third exemption, and like the two above it is TESTED rather than
      // named: `closest('[inert]')` is the browser's own answer to "can this
      // be reached", the same answer the Tab key and a click both get. When
      // the mobile result panel covers the map, index.html marks the map
      // region inert precisely so its thirteen controls leave the tab order -
      // reporting them as "covered" afterwards would fail the audit on the fix
      // for the defect it found.
      //
      // Deliberately NOT `aria-hidden`: that hides from assistive tech while
      // leaving the element clickable and focusable, so it would exempt
      // controls that a finger can still reach. `inert` is the one that
      // actually removes it.
      if (node.closest('[inert]')) continue;
      const top = document.elementFromPoint(cx, cy);
      if (!top || node === top || node.contains(top) || top.contains(node)) continue;
      covered.push({
        tag: node.tagName.toLowerCase(),
        id: node.id || '',
        text: (node.textContent || '').trim().slice(0, 20),
        // NAME THE COVERER IDENTIFIABLY, CLASS INCLUDED (2026-09-01, audit D3).
        //
        // This read `tagName + (id ? '#'+id : '')` and cost a day. At 844x390
        // the coverer was `div.search-box` - the full-width sticky search card
        // - which carries no id, so the report read literally
        // `legend-toggle covered by div`. Nothing false was printed; the one
        // field that identified the element simply was not emitted, and "a
        // div" beside a legend full of divs was read as one of the legend's
        // own rows. The fix written from that reading (make the sticky toggle
        // opaque, raise it above the rows) was already committed while the
        // gate still reported 1 of 71, and would have covered the primary
        // search input had it worked.
        //
        // The elements that do the covering are anonymous layout wrappers by
        // nature, so id-only is at its weakest exactly where it is needed.
        // `classList` rather than `className`, because on an SVG element
        // `className` is an SVGAnimatedString and stringifies to `[object
        // SVGAnimatedString]`; two classes is enough to identify without
        // turning a utility-class stack into a paragraph.
        by:
          top.tagName.toLowerCase() +
          (top.id ? '#' + top.id : '') +
          Array.from(top.classList || [])
            .slice(0, 2)
            .map((c) => '.' + c)
            .join(''),
      });
    }

    // CLIPPED ABOVE THE VIEWPORT. The vertical twin of `unreachable`, and the
    // reason it exists: the map legend measured 711px tall and rendered from
    // y=-98 at 390x844 and y=-374 at 320x568, so its heading and its first
    // colour bands were above the top of the screen. This audit passed at all
    // ten viewports throughout, because clipping off the TOP is neither
    // horizontal overflow nor a control past the horizontal edge.
    //
    // Same honesty rule as scrollableOnX: a pane with a scrollable ancestor on
    // y can legitimately park content above the fold, so walk up for one.
    const scrollableOnY = (node) => {
      for (let el = node.parentElement; el && el !== document.body; el = el.parentElement) {
        const s = getComputedStyle(el);
        if (
          (s.overflowY === 'auto' || s.overflowY === 'scroll') &&
          el.scrollHeight > el.clientHeight + 1
        ) {
          return true;
        }
      }
      return false;
    };

    const clippedAbove = [];
    for (const node of document.querySelectorAll(
      '#map-legend, .map-legend, .legend-group-title, button, a[href], [role="button"]'
    )) {
      const r = node.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const s = getComputedStyle(node);
      if (s.visibility === 'hidden' || s.display === 'none') continue;
      if (r.top >= -1) continue;
      if (scrollableOnY(node)) continue;
      // An element that scrolls itself is fine too - that is the fix the
      // legend received rather than an exemption it was granted.
      if (node.scrollHeight > node.clientHeight + 1) {
        const own = getComputedStyle(node);
        if (own.overflowY === 'auto' || own.overflowY === 'scroll') continue;
      }
      // OFF-SCREEN UNTIL FOCUSED is a required pattern, not a defect. The skip
      // link on every page here sits at top=-40px precisely so it does not
      // occupy space until a keyboard user tabs to it - WCAG 2.4.1 is satisfied
      // BY that behaviour, so flagging it would have this audit arguing with
      // the a11y one.
      //
      // Tested rather than name-matched: focus it and see whether it comes
      // back. A `.skip-link` allow-list would also excuse a genuinely broken
      // element that happened to carry the class, and would miss the same
      // pattern under any other name. Focus is restored afterwards so the
      // page is left as it was found.
      if (typeof node.focus === 'function') {
        const previous = document.activeElement;
        // SUPPRESS THE TRANSITION FOR THE PROBE. `.skip-link` carries
        // `transition: top 0.15s`, so a rect read immediately after focus()
        // reports the position it is moving AWAY from - which is how this
        // exemption failed on its first run and flagged the skip link at all
        // ten viewports. Measuring the settled position without waiting 150ms
        // per element keeps the audit fast and deterministic.
        const priorTransition = node.style.transition;
        node.style.transition = 'none';
        node.focus({ preventScroll: true });
        const focused = node.getBoundingClientRect();
        if (previous && typeof previous.focus === 'function') {
          previous.focus({ preventScroll: true });
        } else {
          node.blur();
        }
        node.style.transition = priorTransition;
        if (focused.top >= -1) continue;
      }
      clippedAbove.push({
        tag: node.tagName.toLowerCase(),
        id: node.id || '',
        cls: (node.className || '').toString().slice(0, 30),
        top: Math.round(r.top),
      });
    }

    // A STICKY CONTROL IS NEVER CUT BY ITS OWN SCROLLER (2026-12-07). Sticky is how a control stays
    // whole while what it heads scrolls past it (the legend's button, the result card's close), so a
    // scroller shorter than its own sticky control hides part of the one thing meant to stay. On a phone
    // on its side the legend's height cap left its closed box 26 px for a 32 px button (568x320: 41% of
    // "Legend" shown, 50% at 740x360), an empty box over a grey bar on the live site, and every check
    // above passed: a tap at the button's centre still reached it, and nothing was off the screen.
    const cutShort = [];
    for (const node of document.querySelectorAll('button, a[href], [role="button"]')) {
      const s = getComputedStyle(node);
      if (s.position !== 'sticky' || s.display === 'none' || s.visibility === 'hidden') continue;
      const r = node.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (node.closest('[inert]')) continue;
      let port = null;
      for (let el = node.parentElement; el && el !== document.body; el = el.parentElement) {
        if (/auto|scroll|hidden|clip/.test(getComputedStyle(el).overflowY)) {
          port = el;
          break;
        }
      }
      if (!port) continue;
      const top = port.getBoundingClientRect().top + port.clientTop;
      const bottom = top + port.clientHeight;
      const shown = Math.max(0, Math.min(r.bottom, bottom) - Math.max(r.top, top));
      if (shown >= r.height - 1) continue;
      cutShort.push({
        tag: node.tagName.toLowerCase(),
        id: node.id || '',
        text: (node.textContent || '').trim().slice(0, 20),
        shownPct: Math.round((100 * shown) / r.height),
        port:
          port.tagName.toLowerCase() +
          (port.id ? '#' + port.id : '') +
          Array.from(port.classList || [])
            .slice(0, 2)
            .map((c) => '.' + c)
            .join(''),
      });
    }

    // A CONTROL ON SCREEN IS ONE A FINGER CAN PRESS (2026-12-07). The check above `covered` excuses anything inert,
    // because inert is how a control the panel hides leaves the tab order. But inert is invisible: a control can be
    // drawn, with nothing over it, and still ignore every tap. With a result open on a phone the city chips and the
    // country tabs sat above the card, drawn and inert, at every phone size (index.html marked the map's every child
    // once the panel's BOX held the map's, measured when the panel was opaque). A hit test skips an inert node, so
    // one that falls through to the node's own ancestor means nothing covers it: it is dead, not hidden.
    const dead = [];
    for (const node of document.querySelectorAll('button, a[href], input, select, [role="button"]')) {
      if (!node.closest('[inert]')) continue;
      const r = node.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const s = getComputedStyle(node);
      if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) continue;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      if (cx < 0 || cy < 0 || cx > doc.clientWidth || cy > window.innerHeight) continue;
      if (parkedOutsideScroller(node, r)) continue;
      const top = document.elementFromPoint(cx, cy);
      if (!top || !top.contains(node)) continue;
      dead.push({
        tag: node.tagName.toLowerCase(),
        id: node.id || '',
        text: (node.textContent || '').trim().slice(0, 20),
      });
    }

    return {
      dead: dead.slice(0, 8),
      deadCount: dead.length,
      overflowBy,
      offenders: wide.slice(0, 5),
      offenderCount: wide.length,
      unreachable: unreachable.slice(0, 8),
      unreachableCount: unreachable.length,
      covered: covered.slice(0, 8),
      coveredCount: covered.length,
      clippedAbove: clippedAbove.slice(0, 8),
      clippedAboveCount: clippedAbove.length,
      cutShort: cutShort.slice(0, 8),
      cutShortCount: cutShort.length,
      smallTargets: small.slice(0, 5),
      smallCount: small.length,
      bodyFontPx: parseFloat(getComputedStyle(document.body).fontSize),
    };
  });

  results.push({ meta, vp, audit, consoleErrors });
  await page.close();
  }
}

await browser.close();

console.log(`\nResponsive audit: ${BASE || RAW_TARGET}\n`);

// A page whose url resolved to nothing is a hard failure. Skipping it would
// quietly recreate the single-page coverage this widening removed.
for (const meta of unresolved) {
  console.log(`UNRESOLVED    ${meta.name} (${slugOf(meta)}) - no url served at either form`);
  failures += 1;
}
let lastPage = null;
for (const { meta, vp, audit, consoleErrors } of results) {
  if (meta.name !== lastPage) {
    console.log(`${lastPage ? '\n' : ''}# ${meta.name}`);
    lastPage = meta.name;
  }
  const overflow = audit.overflowBy > 1;
  const stranded = audit.unreachableCount > 0;
  const coveredUp = audit.coveredCount > 0;
  const clipped = audit.clippedAboveCount > 0;
  const cut = audit.cutShortCount > 0;
  const deadOn = audit.deadCount > 0;
  const flag = overflow
    ? 'OVERFLOW'
    : stranded
      ? 'STRANDED'
      : coveredUp
        ? 'COVERED '
        : clipped
          ? 'CLIPPED '
          : cut
            ? 'CUT     '
            : deadOn
              ? 'DEAD    '
              : 'ok      ';
  if (overflow || stranded || coveredUp || clipped || cut || deadOn) failures += 1;

  console.log(
    `${flag} ${String(vp.w).padStart(4)}x${String(vp.h).padEnd(5)} ${vp.name}`
  );
  if (stranded) {
    console.log(
      `         ${audit.unreachableCount} control(s) past the viewport edge with no way to scroll to them:`
    );
    for (const u of audit.unreachable) {
      console.log(`           <${u.tag} class="${u.cls}"> "${u.text}" ${u.left}..${u.right}`);
    }
  }
  if (coveredUp) {
    console.log(
      `         ${audit.coveredCount} control(s) sit under another element:`
    );
    for (const c of audit.covered) {
      console.log(
        `           ${c.tag}${c.id ? '#' + c.id : ''} ${c.text ? `"${c.text}"` : ''} covered by ${c.by}`
      );
    }
  }
  if (clipped) {
    console.log(
      `         ${audit.clippedAboveCount} element(s) clipped above the viewport:`
    );
    for (const c of audit.clippedAbove) {
      console.log(`           ${c.tag}${c.id ? '#' + c.id : `.${c.cls}`} top=${c.top}px`);
    }
  }
  if (cut) {
    console.log(`         ${audit.cutShortCount} sticky control(s) cut short by their own scroller:`);
    for (const c of audit.cutShort) {
      console.log(
        `           ${c.tag}${c.id ? '#' + c.id : ''} ${c.text ? `"${c.text}"` : ''} ${c.shownPct}% shown in ${c.port}`
      );
    }
  }
  if (deadOn) {
    console.log(`         ${audit.deadCount} control(s) on screen, uncovered, that no tap can reach (inert):`);
    for (const c of audit.dead) {
      console.log(`           ${c.tag}${c.id ? '#' + c.id : ''} ${c.text ? `"${c.text}"` : ''}`);
    }
  }
  if (overflow) {
    console.log(`         page is ${audit.overflowBy}px wider than the viewport`);
    for (const o of audit.offenders) {
      console.log(`         <${o.tag} class="${o.cls}"> spans ${o.left}..${o.right}`);
    }
    if (audit.offenderCount > audit.offenders.length) {
      console.log(`         ...and ${audit.offenderCount - audit.offenders.length} more`);
    }
  }
  if (audit.smallCount) {
    console.log(`         ${audit.smallCount} tap target(s) under 24x24:`);
    for (const t of audit.smallTargets) {
      console.log(`           <${t.tag}> "${t.text}" ${t.size}`);
    }
  }
  if (consoleErrors.length) {
    console.log(`         ${consoleErrors.length} page error(s): ${consoleErrors[0].slice(0, 90)}`);
  }
}

console.log(
  failures === 0
    ? `\nNo horizontal overflow, no stranded, covered, cut-short or dead controls, nothing clipped ` +
      `above the fold: ${results.length} page/viewport ` +
      `combinations across ${PAGES.length} pages.`
    : `\n${failures} of ${results.length} page/viewport combinations overflow, strand, cover, ` +
      `cut short or deaden a control, or clip content above the fold.`
);
// A stub cannot report its own absence. Every run loads
// score-demo/status.html, which probes the API on load, so zero
// interceptions means the predicate stopped matching and this gate is
// spending the public demo key again.
const totalStubbed = stubHits.reduce((n, h) => n + h.count, 0);
if (!assertStubFired({ count: totalStubbed }, 'responsive')) failures += 1;

process.exit(failures === 0 ? 0 : 1);
