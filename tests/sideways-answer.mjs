// A phone on its side: can the answer be READ, and is the map beside it one you can use?
//
// WHY THIS EXISTS (2026-12-10, Bill's pick B). With an answer open at 568x320 the result card had a 62 px window and
// none of the answer's words were in it; at 844x390, 132 px and the first line. Every gate passed: tests/responsive.mjs
// asks whether a CONTROL can be pressed, and nothing asked whether the answer could be seen. While an answer is open on
// a short screen the map now takes the left 42% and the answer the right, full height.
//
// WHAT IT ASSERTS, at four sideways sizes, through the page and never through its CSS:
//   - a council's headline is wholly on screen, uncut and uncovered, with nothing scrolled;
//   - the map is beside the card, not under it; the chosen council is in view and a finger on it reaches the map;
//   - a tap on ANOTHER council opens that one (the map beside an answer is live, not a picture);
//   - the panel still has its h2 for a screen reader, and the city on screen is in view in its narrowed strip;
//   - a postcode's pin is on the map, clear of the search card and the legend. Every redraw dropped it, 160 ms after each
//     search on a phone, and the card hid that;
//   - a council chosen while the map is zoomed in somewhere else is brought into view;
//   - closing gives the whole map back, fitted, with Layers and no pin;
//   - and what a code review found the first version of this test could not see (2026-12-10): a city still loading is
//     drawn once, whatever is pressed meanwhile; a new search is SEEN to be on its way; the visitor's own zoom is kept; the
//     planes layer's card never stands over the council just tapped; a San Francisco neighbourhood is an answer too;
//   - turning an upright phone on its side with an answer open gets the same layout, and turning it back undoes it.
// And where it must NOT apply: upright, a desktop, and an upright phone made short by its keyboard (390x420).
//
// postcodes.io is stubbed with its real shape and every other off-site request aborted: no network.
//
//   node tests/sideways-answer.mjs

import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8983;
const TYPES = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.json': 'application/json',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
};
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (!extname(p)) p = p.replace(/\/$/, '') + '/index.html';
  try {
    const buf = await readFile(join(ROOT, p));
    res.writeHead(200, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream' });
    res.end(buf);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${PORT}/`;

// A real postcodes.io shape, trimmed to what the page reads.
const SW11 = {
  postcode: 'SW11 1AA', latitude: 51.46457, longitude: -0.17046, admin_district: 'Wandsworth', admin_ward: 'Shaftesbury & Queenstown',
  country: 'England', lsoa: 'Wandsworth 002B', codes: { admin_district: 'E09000032' },
};
const SIDEWAYS = [
  [568, 320],
  [667, 375],
  [844, 390],
  [915, 412],
];

const failures = [];
let checks = 0;
function check(where, what, ok, saw) {
  checks++;
  if (!ok) failures.push(`${where}: ${what}${saw === undefined ? '' : ` (${typeof saw === 'string' ? saw : JSON.stringify(saw)})`}`);
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${where.padEnd(9)} ${what}`);
}

const browser = await chromium.launch();

async function open(width, height, query = '', before = async () => {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: width < 1000, hasTouch: width < 1000, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) =>
    /api\.postcodes\.io\/postcodes\/SW11(%20)?1AA$/i.test(route.request().url())
      ? route.fulfill({ contentType: 'application/json', body: JSON.stringify({ status: 200, result: SW11 }) })
      : route.abort()
  );
  await before(page);
  await page.goto(BASE + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelectorAll('path.borough').length > 4, null, { timeout: 30000 });
  return { ctx, page };
}
const answered = (page, name) =>
  page.waitForFunction(
    (n) => document.querySelector('#sidebar-content .answer-card .ac-head')?.textContent.trim() && document.querySelector('.ac-where').textContent.includes(n),
    name, { timeout: 20000 }
  );
// A redraw is asked for 160 ms after a result and a flight takes 450: what is measured is the map at rest.
const settle = (page) => page.waitForTimeout(1300);

/** Everything measured from the page as drawn: boxes, and what a finger would reach. */
const look = (page) =>
  page.evaluate(() => {
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      if (!r.width || !r.height || s.display === 'none' || s.visibility === 'hidden') return null;
      return { l: r.left, t: r.top, r: r.right, b: r.bottom };
    };
    const $ = (s) => document.querySelector(s);
    const at = (x, y) => document.elementFromPoint(x, y);
    const card = $('#tab-analysis');
    const head = $('#sidebar-content .ac-head');
    const h = box(head);
    const c = box(card);
    // Each line of the headline, at its left, middle and right: inside the card's window and not under anything.
    let headRead = false;
    if (h && c) {
      const range = document.createRange();
      range.selectNodeContents(head);
      const lines = [...range.getClientRects()].filter((r) => r.width > 1);
      headRead =
        lines.length > 0 &&
        lines.every(
          (r) =>
            r.top >= c.t && r.bottom <= c.b && r.bottom <= innerHeight &&
            [r.left + 2, (r.left + r.right) / 2, r.right - 2].every((x) => head.contains(at(x, (r.top + r.bottom) / 2)))
        );
    }
    const mid = (b) => b && { x: (b.l + b.r) / 2, y: (b.t + b.b) / 2 };
    const onMap = (p) => Boolean(p && at(p.x, p.y)?.closest('#map-svg'));
    const sel = box($('.layer-selection'));
    const pin = mid(box($('.postcode-pin circle')));
    const strip = box($('#city-selector'));
    const chip = box($('.city-btn.active'));
    return {
      head: headRead, window: card?.clientHeight ?? 0, scrolled: card?.scrollTop ?? 0, card: c, map: box($('#map-container')),
      search: box($('.search-box')), legend: box($('#map-legend')), layers: box($('#layers-trigger')),
      sel, selOnMap: onMap(mid(sel)), pin, pinOnMap: onMap(pin),
      title: getComputedStyle($('.sidebar-header')).display !== 'none' && $('#sidebar-title').textContent,
      chipSeen: Boolean(strip && chip && chip.l >= strip.l - 1 && chip.r <= strip.r + 1),
      overX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
const round = (b) => b && Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Math.round(v)]));
const beside = (m) => Boolean(m.card && m.map && m.map.r <= m.card.l + 1 && m.map.r - m.map.l > 150);

for (const [w, h] of SIDEWAYS) {
  const at = `${w}x${h}`;
  // A council, opened by its link.
  {
    const { ctx, page } = await open(w, h, '?borough=Hounslow');
    await answered(page, 'Hounslow');
    await settle(page);
    const m = await look(page);
    check(at, 'the whole headline is on screen, nothing scrolled', m.head && m.scrolled === 0, { window: m.window });
    check(at, 'the answer has most of the height', m.window >= h * 0.7, `${m.window} px of ${h}`);
    check(at, 'the map is beside the answer, and the page does not drift', beside(m) && m.overX === 0, { map: round(m.map), card: round(m.card) });
    const inColumn = m.sel && m.sel.l >= 0 && m.sel.r <= m.map.r && m.sel.t >= m.search.b && m.sel.b <= m.map.b;
    const clear = m.sel && m.legend && (m.sel.l >= m.legend.r || m.sel.b <= m.legend.t);
    check(at, 'the chosen council is in view, clear of the search card and the legend', inColumn && clear && m.selOnMap, { sel: round(m.sel), legend: round(m.legend) });
    check(at, "the panel keeps its heading for a screen reader", m.title === 'HOUNSLOW', String(m.title));

    // The planes layer's district card opens on a tap beside the answer. The map's controls are switched off under a
    // card that covers them; this one would open switched off too, drawn and dead. Shown here as showPlanesCard() shows
    // it, because its own data is built, not checked in. What the finger LANDS ON is the check: through a dead card it
    // reaches the map, and a tap on the map closes the card too, so "it closed" passed on the defect.
    await page.evaluate(() => {
      window.__landed = null;
      document.addEventListener('click', (e) => { window.__landed = e.target.closest('.pc-close') ? 'its close button' : e.target.closest('#map-svg') ? 'the map' : e.target.tagName; }, { capture: true, once: true });
    });
    const spotX = await page.evaluate(() => {
      const card = document.getElementById('planes-card');
      card.style.left = '8px';
      card.style.top = '126px';
      card.hidden = false;
      const r = card.querySelector('.pc-close').getBoundingClientRect();
      return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
    });
    await page.touchscreen.tap(spotX.x, spotX.y);
    const shut = await page.waitForFunction(() => document.getElementById('planes-card').hidden, null, { timeout: 3000 }).then(() => true, () => false);
    const landed = await page.evaluate(() => window.__landed);
    check(at, "the planes layer's district card can be pressed beside the answer", shut && landed === 'its close button', { shut, landed });
    await page.evaluate(() => { document.getElementById('planes-card').hidden = true; });

    // Another council, by a finger on the map.
    const spot = await page.evaluate(() => {
      const want = [...document.querySelectorAll('path.borough')].find((p) => /Bromley/.test(getName(d3.select(p).datum())));
      const r = want.getBoundingClientRect();
      return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
    });
    await page.touchscreen.tap(spot.x, spot.y);
    const opened = await answered(page, 'Bromley').then(() => true, () => false);
    check(at, 'a tap on another council opens it', opened, await page.evaluate(() => document.querySelector('.ac-where')?.textContent));

    // Closed: the whole map back.
    await page.tap('#result-close');
    await settle(page);
    const c = await look(page);
    const fitted = await page.evaluate(() => {
      const b = document.querySelector('.layer-boroughs').getBoundingClientRect();
      const s = document.getElementById('map-container').getBoundingClientRect();
      return { off: Math.abs((b.left + b.right) / 2 - (s.left + s.right) / 2), inside: b.left >= s.left - 1 && b.right <= s.right + 1 && b.bottom <= s.bottom + 1 };
    });
    check(at, 'closing gives the whole map back, centred, with Layers', c.map.r - c.map.l === w && c.layers && !c.card && fitted.inside && fitted.off < w * 0.06, { map: round(c.map), layers: Boolean(c.layers), fitted });
    check(at, 'no page error', page.errors.length === 0, page.errors.join(' | '));
    await ctx.close();
  }
  // A postcode, by the search box; then a council far from where the map has been zoomed to.
  {
    const { ctx, page } = await open(w, h);
    await page.fill('#search-input', 'SW11 1AA');
    await page.press('#search-input', 'Enter');
    await answered(page, 'SW11 1AA');
    await settle(page);
    const m = await look(page);
    const clear = m.pin && m.pin.y > m.search.b + 8 && m.pin.x < m.map.r - 8 && m.pin.x > 8 && !(m.pin.x < m.legend.r + 8 && m.pin.y > m.legend.t - 8);
    check(at, "a postcode's pin is on the map, in view", beside(m) && clear && m.pinOnMap, { pin: m.pin, map: round(m.map) });
    await page.evaluate(() => {
      const c = document.getElementById('map-container');
      const [x, y] = projection([0.18, 51.56]); // Havering, at the other end of London
      svg.call(zoom.transform, d3.zoomIdentity.translate(c.clientWidth / 2 - x * 6, 190 - y * 6).scale(6));
      selectBoroughByName('Hounslow');
    });
    await answered(page, 'Hounslow');
    await settle(page);
    const z = await look(page);
    const k = await page.evaluate(() => d3.zoomTransform(svg.node()).k);
    const middle = z.sel && { x: (z.sel.l + z.sel.r) / 2, y: (z.sel.t + z.sel.b) / 2 };
    check(at, 'a council chosen with the map zoomed elsewhere is brought into view, at that zoom',
      k === 6 && middle && middle.x > 0 && middle.x < z.map.r && middle.y > z.search.b && middle.y < z.map.b, { middle, k });
    check(at, "the last answer's pin does not stay under a new one", !z.pin, z.pin);
    await page.tap('#result-close');
    await settle(page);
    const c = await look(page);
    const off = c.sel && Math.abs((c.sel.l + c.sel.r) / 2 - w / 2);
    check(at, 'closing a zoomed map keeps what was in its middle there', c.map.r - c.map.l === w && off !== null && off < 60, { off, sel: round(c.sel) });
    check(at, 'no page error', page.errors.length === 0, page.errors.join(' | '));
    await ctx.close();
  }
}

// The strip narrows to the column: its last city must not be left out of sight. Measured from the registry's order.
{
  const { ctx, page } = await open(568, 320, '?city=manchester');
  await page.waitForFunction(() => currentCity === 'manchester' && document.querySelectorAll('path.borough').length === 10, null, { timeout: 20000 });
  await page.evaluate(() => { document.getElementById('city-selector').scrollLeft = 0; selectBoroughByName('Trafford'); });
  await answered(page, 'Trafford');
  await settle(page);
  const m = await look(page);
  check('568x320', 'the city on screen is in view in its narrowed strip', beside(m) && m.chipSeen);
  await ctx.close();
}

/** Holds a file back until `release()`; `asked` says the page is waiting for it. */
function gate() {
  const g = { asked: false };
  const opened = new Promise((r) => (g.release = r));
  g.hold = (url, answer) => (page) =>
    page.route(url, async (route) => {
      g.asked = true;
      await opened;
      await (answer ? answer(route) : route.continue()).catch(() => {});
    });
  return g;
}
const until = async (fn, ms = 10000) => {
  for (const end = Date.now() + ms; Date.now() < end; ) {
    if (await fn()) return true;
    await new Promise((r) => setTimeout(r, 50));
  }
  return false;
};

// A city whose outlines are on their way, and something pressed meanwhile: each layer is drawn ONCE, in view.
for (const [press, query] of [['#result-close', 'Hounslow'], ['.mobile-nav-btn[data-mview="search"]', 'SW11 1AA'], ['turn', 'Hounslow']]) {
  const g = gate();
  const { ctx, page } = await open(844, 390, '', g.hold(/manchester-boroughs\.json/));
  await page.evaluate((q) => { /\d/.test(q) ? triggerSearch(q) : selectBoroughByName(q); }, query);
  await answered(page, query);
  await settle(page);
  await page.evaluate(() => { switchCity('manchester'); });
  const waiting = await until(() => g.asked);
  if (press === 'turn') {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(400);
    await page.setViewportSize({ width: 844, height: 390 });
  } else await page.tap(press);
  await page.waitForTimeout(500);
  const undrawn = await page.evaluate(() => document.querySelectorAll('path.borough').length === 0);
  g.release();
  await page.waitForFunction(() => document.querySelectorAll('path.borough').length >= 10, null, { timeout: 15000 }).catch(() => {});
  await settle(page);
  const got = await page.evaluate(() => {
    const count = {};
    for (const el of document.querySelectorAll('#map-svg > g > g[class^="layer-"]')) count[el.getAttribute('class')] = (count[el.getAttribute('class')] || 0) + 1;
    const m = document.getElementById('map-container').getBoundingClientRect();
    const seen = [...document.querySelectorAll('path.borough')].filter((p) => {
      const r = p.getBoundingClientRect();
      const x = (r.left + r.right) / 2;
      const y = (r.top + r.bottom) / 2;
      return x > m.left && x < m.right && y > m.top && y < m.bottom;
    }).length;
    return { twice: Object.keys(count).filter((k) => count[k] !== 1), kinds: Object.keys(count).length, seen, pins: document.querySelectorAll('.postcode-pin').length };
  });
  check('844x390', `a city still loading is drawn once, in view (${press === 'turn' ? 'the phone turned' : press.includes('close') ? 'the answer closed' : 'Search pressed'} meanwhile)`,
    waiting && undrawn && got.kinds > 3 && got.twice.length === 0 && got.seen === 10 && got.pins === 0 && page.errors.length === 0, { waiting, undrawn, ...got, errors: page.errors });
  await ctx.close();
}

// A new search over an answer says it is on its way where it can be seen, and only until it lands.
{
  const g = gate();
  const { ctx, page } = await open(568, 320, '?borough=Hounslow');
  await g.hold(/api\.postcodes\.io\/postcodes\/SW11/i, (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ status: 200, result: SW11 }) }))(page);
  await answered(page, 'Hounslow');
  await settle(page);
  await page.fill('#search-input', 'SW11 1AA');
  await page.press('#search-input', 'Enter');
  const waiting = await until(() => g.asked);
  const title = () =>
    page.evaluate(() => {
      const el = document.getElementById('sidebar-title');
      const r = el.getBoundingClientRect();
      const top = document.elementFromPoint(r.left + 20, (r.top + r.bottom) / 2);
      return { text: el.textContent, seen: r.height > 12 && Boolean(top && el.closest('.sidebar-header').contains(top)) };
    });
  const during = await title();
  g.release();
  await answered(page, 'SW11 1AA');
  await settle(page);
  const after = await title();
  check('568x320', 'a new search is seen to be on its way, until it lands', waiting && during.seen && during.text === 'SEARCHING...' && !after.seen && /SW11/.test(after.text), { waiting, during, after });

  // The visitor's own zoom: a browser bar coming or going, or a look at Rankings, is no reason to undo it.
  const k = () => page.evaluate(() => d3.zoomTransform(svg.node()).k);
  const landed = await k();
  await page.evaluate(() => { svg.call(zoom.transform, d3.zoomIdentity); });
  await page.setViewportSize({ width: 568, height: 300 });
  await settle(page);
  const bar = await k();
  await page.tap('.mobile-nav-btn[data-mview="ranking"]');
  await page.waitForTimeout(500);
  await page.tap('.mobile-nav-btn[data-mview="search"]');
  await settle(page);
  check('568x320', "the visitor's own zoom is kept", landed === 2 && bar === 1 && (await k()) === 1, { landed, bar, back: await k() });
  await ctx.close();
}

// The planes layer's card stands beside the place tapped. The tap that opens an answer moves that place, so no card then,
// whether its files are still loading (the first tap) or held (the next); the tap after it, beside the answer, gets one.
// The layer's own files are built, not checked in: one district over the whole picture stands in for them.
{
  const pages = JSON.parse(await readFile(join(ROOT, 'data', 'planes-districts-by-council.json'), 'utf8'));
  const district = Object.values(pages.councils).find((d) => Array.isArray(d) && d.length)[0];
  const files = { westerly: 'a.png', easterly: 'a.png', mixed: 'a.png', districts: 'a.png', district_ids: 'ids.json' };
  const stub = {
    'index.json': { cities: { london: { bounds: [-0.5026926, 51.2913763, 0.3251443, 51.6904259], size: [100, 100], files } } },
    'ids.json': { cell: 100, names: [district], rows: [[1, 1]] },
  };
  const { ctx, page } = await open(844, 390, '', (p) =>
    p.route(/\/data\/planes-layer\//, async (route) => {
      const body = stub[route.request().url().split('/').pop()];
      if (!body) return route.fulfill({ status: 404, body: '' });
      await new Promise((r) => setTimeout(r, 300));
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
    })
  );
  await page.evaluate(() => document.querySelector('[data-layer="planes"]').click());
  const drawn = await page.waitForFunction(() => document.getElementById('planes-img')?.getAttribute('width'), null, { timeout: 5000 }).then(() => true, () => false);
  const tapOn = async (name) => {
    const p = await page.evaluate((n) => {
      const r = [...document.querySelectorAll('path.borough')].find((e) => getName(d3.select(e).datum()).includes(n)).getBoundingClientRect();
      return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
    }, name);
    await page.touchscreen.tap(p.x, p.y);
    const opened = await answered(page, name).then(() => true, () => false);
    await settle(page);
    return opened ? page.evaluate(() => !document.getElementById('planes-card').hidden) : `a tap on ${name} did not open it`;
  };
  const first = await tapOn('Bromley');
  await page.tap('#result-close');
  await settle(page);
  const second = await tapOn('Croydon');
  const beside = await tapOn('Bromley');
  check('844x390', "the planes layer's card never stands over a map that has just moved, and opens on the next tap", drawn && first === false && second === false && beside === true, { drawn, first, second, beside });
  await ctx.close();
}

// A San Francisco neighbourhood has no score, so no answer card; it is an answer all the same, opened from the city's.
{
  const { ctx, page } = await open(568, 320, '?city=bayarea');
  await page.waitForFunction(() => currentCity === 'bayarea' && document.querySelectorAll('path.borough').length > 40, null, { timeout: 20000 });
  await page.evaluate(() => openNeighbourhood('Mission'));
  await page.waitForFunction(() => /MISSION/i.test(document.getElementById('sidebar-title').textContent), null, { timeout: 10000 });
  await settle(page);
  const m = await look(page);
  const named = await page.evaluate(() => {
    const t = document.getElementById('sidebar-title').getBoundingClientRect();
    const x = document.getElementById('result-close').getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(document.querySelector('#sidebar-content .property-note'));
    const under = [...range.getClientRects()].some((r) => r.right > x.left && r.left < x.right && r.bottom > x.top && r.top < x.bottom);
    return { title: t.height > 12 && t.top >= 0, under };
  });
  check('568x320', "a San Francisco neighbourhood stands beside the map too, its name on show, its words clear of the close button", beside(m) && m.window >= 180 && named.title && !named.under, { window: m.window, ...named });
  await ctx.close();
}

// Closing takes a postcode's pin with it, upright too, where no redraw follows a close.
{
  const { ctx, page } = await open(390, 844);
  await page.fill('#search-input', 'SW11 1AA');
  await page.press('#search-input', 'Enter');
  await answered(page, 'SW11 1AA');
  await settle(page);
  const before = await page.evaluate(() => document.querySelectorAll('.postcode-pin').length);
  await page.tap('#result-close');
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => document.querySelectorAll('.postcode-pin').length);
  check('390x844', "closing a postcode's answer takes its pin off the map", before === 1 && after === 0, { before, after });
  await ctx.close();
}

// Turned on its side with the answer open, and back.
{
  const { ctx, page } = await open(390, 844, '?borough=Hounslow');
  await answered(page, 'Hounslow');
  await settle(page);
  const up = await look(page);
  // Upright is layout D (2026-12-14): the card edge to edge under the map's strip, the map whole behind both.
  check('390x844', 'upright, the answer is under the map strip, the map whole behind it', up.map.r - up.map.l === 390 && up.card.l === 0 && up.card.t > 190 && up.head, { map: round(up.map), card: round(up.card) });
  await page.setViewportSize({ width: 844, height: 390 });
  await settle(page);
  const side = await look(page);
  check('turned', 'on its side: the headline read, the council in view beside it', beside(side) && side.head && side.selOnMap && side.sel.r <= side.map.r, { map: round(side.map), sel: round(side.sel) });
  await page.setViewportSize({ width: 390, height: 844 });
  await settle(page);
  const back = await look(page);
  check('turned', 'and back upright: as it was', JSON.stringify(round(back.map)) === JSON.stringify(round(up.map)) && JSON.stringify(round(back.card)) === JSON.stringify(round(up.card)), { map: round(back.map), card: round(back.card) });
  await ctx.close();
}

// "Score where I am" pressed from the KEYBOARD on its side (audit M-8, 2026-12-11): the answer opens beside the map and
// the sideways rule hides the button that held the focus, which fell to <body> (the next Tab went to Legend). Focus goes
// to the search box, which holds the postcode and stands in both layouts. A TAP moves nothing: focusing a text box after
// a tap can bring a phone's keyboard up over the answer. The position and its postcode are stubbed; the answer is real.
for (const how of ['keyboard', 'tap']) {
  const { ctx, page } = await open(568, 320, '', async (p) => {
    await p.addInitScript(([latitude, longitude]) => {
      const stand = {
        getCurrentPosition: (ok) => ok({ coords: { latitude, longitude }, timestamp: Date.now() }),
        watchPosition: () => 0,
        clearWatch: () => {},
      };
      Object.defineProperty(Navigator.prototype, 'geolocation', { configurable: true, get: () => stand });
    }, [SW11.latitude, SW11.longitude]);
    // Registered after open()'s own route, so it is asked first.
    await p.route(/api\.postcodes\.io\/postcodes\?lon=/, (route) =>
      route.fulfill({ contentType: 'application/json', body: JSON.stringify({ status: 200, result: [{ postcode: 'SW11 1AA' }] }) })
    );
  });
  await page.waitForFunction(() => {
    const b = document.getElementById('locate-me');
    return b && !b.hidden && getComputedStyle(b).visibility === 'visible';
  }, null, { timeout: 15000 });
  if (how === 'keyboard') {
    await page.focus('#locate-me');
    await page.keyboard.press('Enter');
  } else {
    await page.tap('#locate-me');
  }
  await answered(page, 'SW11 1AA');
  await settle(page);
  const got = await page.evaluate(() => ({
    hidden: getComputedStyle(document.getElementById('locate-me')).visibility === 'hidden',
    focus: document.activeElement ? document.activeElement.id || document.activeElement.tagName : null,
    box: document.getElementById('search-input').value,
  }));
  const m = await look(page);
  if (how === 'keyboard') {
    check('568x320', '"Score where I am" from the keyboard: the button hides and the focus goes to the search box, the answer still beside the map', got.hidden && got.focus === 'search-input' && got.box === 'SW11 1AA' && beside(m), { ...got, beside: beside(m) });
  } else {
    check('568x320', '"Score where I am" tapped: the button hides and no text box takes the focus', got.hidden && got.focus !== 'search-input' && beside(m), { ...got, beside: beside(m) });
  }
  await ctx.close();
}

// Where it must not apply.
for (const [w, h, why] of [[390, 420, 'an upright phone with its keyboard open'], [1366, 900, 'a desktop']]) {
  const { ctx, page } = await open(w, h, '?borough=Hounslow');
  await answered(page, 'Hounslow');
  await settle(page);
  const got = await page.evaluate(() => ({ beside: answerBesideMap(document.getElementById('map-container')), map: document.getElementById('map-container').clientWidth }));
  check(`${w}x${h}`, `${why} keeps its own layout`, got.beside === false && (w > 900 || got.map === w), got);
  await ctx.close();
}

await browser.close();
server.close();
if (failures.length) {
  console.log(`\nFAIL: ${failures.length} of ${checks}`);
  for (const f of failures) console.log(`  - ${f}`);
  process.exit(1);
}
console.log(`\nPASS: ${checks} checks. On its side, a phone shows the answer and the map beside it.`);
