/**
 * The full map's streets (Bill's yes, 2026-12-31): pictures from our own site under everything the map draws, with place
 * names as text (js/streets.mjs, scripts/build_streets.py).
 *
 * This server answers /streets/ itself, with plain squares and a few names, so the test needs none of the ~13,000
 * gitignored pictures and runs anywhere. What is held, read from what is drawn and never from a flag:
 *   - each picture covers exactly the ground its number names, at the map's own projection, first load and close up;
 *   - they lie under everything, and a press still reaches the council above them;
 *   - the map goes closer with streets, and a line, the pin and a name keep their size there;
 *   - names overlap neither each other nor the page's own words and buttons, and make way for the council labels;
 *   - a finer level that fails to load leaves the last one in place;
 *   - New York, a missing index, missing pictures and no answer at all leave the outlines as they were, closest zoom too,
 *     and so do pictures that stop coming; the next movement asks again;
 *   - close up, the ground in the middle stays there through a press, a turn, a browser bar and a window dragged;
 *   - the credit is in sight on a desktop and, with streets up, in an opened legend on a phone;
 *   - every request for a street goes to this site;
 *   - a search brings the map to the streets round the place (Bill, 2026-12-31), and what comes after it is seen whole;
 *   - what we cover (Bill's pick C, 2026-12-31): the ground outside it is pale and inside it is not, the line lies on its
 *     own ground, the noise colours keep theirs, a press outside says so, and none of it shows when its file is missing.
 *
 *   node tests/streets.mjs
 */
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const ROOT = process.cwd();
const PORT = 8989;
const BASE = `http://127.0.0.1:${PORT}`;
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

const col = (lon, z) => ((lon + 180) / 360) * 2 ** z;
const row = (lat, z) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z;
/** Every square of England at each level. */
const levels = Object.fromEntries(
  [9, 10, 11, 12, 13, 14].map((z) => {
    const rows = [];
    for (let y = Math.floor(row(55.8, z)); y <= Math.floor(row(50, z)); y++) rows.push([y, Math.floor(col(-6, z)), Math.floor(col(2.5, z))]);
    return [z, rows];
  })
);
const cities = ['london', 'manchester', 'leicester'];
const STREETS = { folder: 'test-1', tile: 512, bleed: 2, near: 13, cities, levels, credit: 'Contains OS data' };
const NAMES = [
  ['London', -0.12772, 51.50741, 9, 0],
  ['Lambeth town', -0.12, 51.5055, 9, 1], // on top of London at every distance but the closest: it must give way
  ['Kew', -0.2875, 51.477, 10, 2],
  ['Croydon', -0.0982, 51.3714, 9, 1],
  ['Barnet', -0.2, 51.65, 9, 1],
  ['Hertford', -0.0786, 51.796, 9, 1], // outside COVERED
];
/** What we cover, for this test: a box round London and one far from it, one each way round (a council's outline may be either), packed as build_streets.py packs a ring. */
const boxed = (w, s, e, n) => [[w, s], [e, s], [e, n], [w, n], [w, s]];
const COVERED = [boxed(-0.49, 51.3, 0.3, 51.68).reverse(), boxed(-2.7, 53.35, -1.9, 53.68)];
const pack = (ring) => {
  const whole = ring.map((p) => p.map((v) => Math.round(v * 1e5)));
  return whole.flatMap((p, i) => (i ? [p[0] - whole[i - 1][0], p[1] - whole[i - 1][1]] : p));
};
const INSIDE = [-0.12, 51.45];
const OUTSIDE = [-0.62, 51.4];
const OUTSIDE_NORTH = [-0.1, 51.73]; // on an upright phone London fills the width, so the west of it is off the screen
const NEAR = [['Kew Gardens station', -0.2851, 51.4745, 13, 4]];
/** postcodes.io's own shape, trimmed to what the page reads: two postcodes 400 m apart, their district, one in Manchester. */
const place = (postcode, latitude, longitude, admin_district, admin_ward, code) => ({
  postcode, latitude, longitude, admin_district, admin_ward, country: 'England', lsoa: `${admin_district} 001A`, codes: { admin_district: code },
});
const PLACES = {
  '/postcodes/TW93PZ': place('TW9 3PZ', 51.47744, -0.28452, 'Richmond upon Thames', 'Kew', 'E09000027'),
  '/postcodes/TW93AB': place('TW9 3AB', 51.48011, -0.28801, 'Richmond upon Thames', 'Kew', 'E09000027'),
  '/postcodes/M202RN': place('M20 2RN', 53.42389, -2.23133, 'Manchester', 'Didsbury West', 'E08000003'),
  '/outcodes/TW9': { outcode: 'TW9', latitude: 51.4727, longitude: -0.2863, admin_district: ['Richmond upon Thames'], admin_ward: ['Kew'], country: ['England'] },
};
const SQUARE = '<svg xmlns="http://www.w3.org/2000/svg" width="516" height="516"><rect width="516" height="516" fill="#e4e3e0"/></svg>';

const server = createServer(async (req, res) => {
  const p = join(ROOT, normalize(decodeURIComponent(req.url.split('?')[0])));
  if (!p.startsWith(ROOT)) return res.writeHead(403).end();
  try {
    const body = await readFile(p);
    res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

let failures = 0;
let passed = 0;
const ok = (cond, name, detail = '') => {
  if (cond) passed += 1;
  else failures += 1;
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${name}${!cond && detail ? `: ${detail}` : ''}`);
};

const browser = await chromium.launch();

/** A page of the map; `streets` answers a path under /streets/ with [status, type, body], or null for no answer. */
async function open({ width = 1366, height = 900, phone = false, streets = standard, query = '', hold = null, motion = false } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    isMobile: phone,
    hasTouch: phone,
    serviceWorkers: 'block',
    reducedMotion: motion ? 'no-preference' : 'reduce',
  });
  const page = await context.newPage();
  page.said = [];
  if (hold) [page.hold, page.held] = hold;
  page.asked = [];
  page.on('pageerror', (e) => page.said.push(e.message));
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (page.hold?.test(url.pathname)) await page.held;
    if (page.hold2?.test(url.pathname)) await page.held2;
    if (url.hostname === 'api.postcodes.io') {
      const result = PLACES[url.pathname];
      return route.fulfill({ status: result ? 200 : 404, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify(result ? { status: 200, result } : { status: 404, error: 'Not found' }) });
    }
    if (url.pathname.includes('/streets/')) {
      page.asked.push(url.href);
      const answer = (page.streets || streets)(url.pathname.replace(/^\/streets\//, ''));
      return answer ? route.fulfill({ status: answer[0], contentType: answer[1], body: answer[2] }) : route.abort();
    }
    return url.origin === BASE ? route.continue() : route.abort();
  });
  await page.goto(`${BASE}/index.html${query}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('.layer-labels') && document.querySelector('.borough'), null, { timeout: 30000 });
  return page;
}
function standard(path) {
  if (path === 'index.json') return [200, 'application/json', JSON.stringify(STREETS)];
  if (path.endsWith('covered.json')) return [200, 'application/json', JSON.stringify(COVERED.map(pack))];
  if (path.endsWith('-near.json')) return [200, 'application/json', JSON.stringify(NEAR)];
  if (path.endsWith('.json')) return [200, 'application/json', JSON.stringify(NAMES)];
  return [200, 'image/svg+xml', SQUARE];
}
/** The map at rest: every picture asked for has answered, one level is left, and the names are drawn. */
const settled = (page) =>
  page
    .waitForFunction(
      () => {
        const levels = document.querySelectorAll('.layer-streets > g');
        const names = document.querySelectorAll('.layer-street-names text').length;
        const now = `${levels[0]?.dataset.level}/${document.querySelectorAll('.layer-streets image').length}/${names}`;
        const same = window.__was === now;
        window.__was = now;
        return same && levels.length === 1 && names && !document.querySelector('.layer-streets image:not([data-done])');
      },
      null,
      { timeout: 15000, polling: 250 }
    )
    .then(() => true, () => false);
/** The map with this place in the middle, k times its first size. */
const goTo = (page, lon, lat, k) =>
  page.evaluate(
    ([lon, lat, k]) => {
      window.__was = null;
      const box = document.getElementById('map-svg').getBoundingClientRect();
      const [x, y] = projection([lon, lat]);
      svg.call(zoom.transform, d3.zoomIdentity.translate(box.width / 2 - x * k, box.height / 2 - y * k).scale(k));
    },
    [lon, lat, k]
  );
/** Where a place is on screen, from the map's own corner; and the metres of ground under one screen pixel. */
const spot = (page, lon, lat) =>
  page.evaluate(
    ([lon, lat]) => {
      const t = d3.zoomTransform(document.getElementById('map-svg'));
      const [x, y] = t.apply(projection([lon, lat]));
      return { x, y, k: t.k, metres: (6371000 * Math.cos((lat * Math.PI) / 180)) / (projection.scale() * t.k) };
    },
    [lon, lat]
  );
/** The map after a redraw: it waits 160 ms for the box to settle, and a flight takes one frame here (reduced motion). */
const redrawn = (page) => page.waitForTimeout(900);
/** How far, in screen pixels, each picture lies from the ground its number names. */
const misplaced = (page) =>
  page.evaluate(() => {
    const t = d3.zoomTransform(document.getElementById('map-svg'));
    const svgBox = document.getElementById('map-svg').getBoundingClientRect();
    const deg = 180 / Math.PI;
    let worst = 0;
    const images = [...document.querySelectorAll('.layer-streets image')];
    for (const img of images) {
      const z = Number(img.parentElement.dataset.level);
      const [x, y] = img.dataset.square.split('/').map(Number);
      if (!img.getAttribute('href').endsWith(`/${z}/${x}/${y}.webp`)) return { worst: Infinity, n: images.length };
      const at = (cx, cy) => t.apply(projection([(cx / 2 ** z) * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - (2 * cy) / 2 ** z))) * deg]));
      const [x0, y0] = at(x, y);
      const [x1, y1] = at(x + 1, y + 1);
      const over = ((x1 - x0) * 2) / 512; // each picture carries 2 of its 512 px of its neighbours on every side
      const b = img.getBoundingClientRect();
      const off = [b.left - svgBox.left - (x0 - over), b.top - svgBox.top - (y0 - over), b.right - svgBox.left - (x1 + over), b.bottom - svgBox.top - (y1 + over)];
      worst = Math.max(worst, ...off.map(Math.abs));
    }
    return { worst, n: images.length };
  });
/** Names on show that touch another name, or the page's own words and buttons over the map. */
const crowded = (page) =>
  page.evaluate(() => {
    const names = [...document.querySelectorAll('.layer-street-names text')].map((t) => ({ what: t.textContent, b: t.getBoundingClientRect() }));
    const others = [...document.querySelectorAll('.map-title, .country-selector, .city-selector, .map-controls, .layer-toggles, .layers-trigger, .map-legend, .site-footer, .layer-labels text, .postcode-pin')]
      .map((e) => ({ what: e.id || e.getAttribute('class') || e.textContent, b: e.getBoundingClientRect() }))
      .filter((o) => o.b.width);
    const hit = (p, q) => p.left < q.right && p.right > q.left && p.top + 2 < q.bottom && p.bottom - 3 > q.top;
    const out = [];
    names.forEach((n, i) => [...names.slice(i + 1), ...others].forEach((o) => hit(n.b, o.b) && out.push(`${n.what} on ${o.what}`)));
    return { n: names.length, out };
  });
const seen = (page) =>
  page.evaluate(() => {
    const shown = (e) => !!e && e.getClientRects().length > 0;
    const credit = [...document.querySelectorAll('.site-footer span')].find((s) => s.textContent.includes('Contains OS data'));
    return {
      pictures: document.querySelectorAll('.layer-streets image').length,
      names: document.querySelectorAll('.layer-street-names text').length,
      fill: getComputedStyle(document.querySelector('.borough')).fill,
      closest: zoom.scaleExtent()[1],
      footer: shown(credit),
      legend: shown(document.getElementById('legend-os')),
    };
  });
/** What is said about coverage: the pale ground at two places, how far the line lies from its own ground, key and card. */
const edge = (page) =>
  page.evaluate(
    ([ring, inside, outside]) => {
      const shown = (e) => !!e && e.getClientRects().length > 0;
      const veil = document.querySelector('.layer-uncovered path');
      const line = document.querySelector('.layer-coverage .is-line');
      const card = document.getElementById('outside-card');
      const said = { key: shown(document.getElementById('legend-covered')), card: shown(card) && card.textContent, drawn: !!veil || !!line };
      if (!veil || !line) return said;
      const pale = (at) => {
        const [x, y] = projection(at);
        return veil.isPointInFill(new DOMPoint(x, y));
      };
      // The line's own box, all its rings, against where the ground they were given is now.
      const t = d3.zoomTransform(document.getElementById('map-svg'));
      const b = line.parentElement.getBBox();
      const want = ring.map(projection);
      const off = [b.x - Math.min(...want.map((p) => p[0])), b.y - Math.min(...want.map((p) => p[1])), b.x + b.width - Math.max(...want.map((p) => p[0])), b.y + b.height - Math.max(...want.map((p) => p[1]))];
      const order = [...line.closest('.layer-coverage').parentElement.children].map((e) => e.getAttribute('class')?.split(' ')[0]);
      return {
        ...said,
        inside: pale(inside),
        outside: pale(outside),
        off: Math.max(...off.map(Math.abs)) * t.k,
        width: parseFloat(getComputedStyle(line).strokeWidth) * t.k,
        paths: [...line.parentElement.children].map((e) => e.getAttribute('class') || 'pale').join(' '),
        order,
        names: Object.fromEntries([...document.querySelectorAll('.layer-street-names text')].map((n) => [n.textContent, getComputedStyle(n).fill])),
      };
    },
    [COVERED.flat(), INSIDE, OUTSIDE]
  );
/** A click or a tap on a place. */
async function press(page, [lon, lat]) {
  const at = await spot(page, lon, lat);
  const map = await page.evaluate(() => document.getElementById('map-svg').getBoundingClientRect().toJSON());
  await (page.viewportSize().width < 900 ? page.touchscreen.tap(map.left + at.x, map.top + at.y) : page.mouse.click(map.left + at.x, map.top + at.y));
  await page.waitForTimeout(400);
}
const CLEAR = /^(transparent|rgba\(0, 0, 0, 0\))$/;

async function desktop() {
  const page = await open();
  ok(await settled(page), 'London opens with its streets');
  let at = await misplaced(page);
  ok(at.n > 6 && at.worst < 0.6, 'every picture lies on the ground its number names', JSON.stringify(at));
  const first = await page.evaluate(() => document.querySelector('.layer-streets').parentElement.firstElementChild.getAttribute('class'));
  ok(first === 'layer-streets', 'the pictures lie under everything the map draws', first);
  let s = await seen(page);
  ok(CLEAR.test(s.fill), 'the councils above them are clear', s.fill);
  ok(s.closest > 20, 'the map goes closer than without them', String(s.closest));
  ok(s.footer, "Ordnance Survey's credit is in sight");
  let c = await crowded(page);
  ok(c.n >= 3 && !c.out.length, 'no name lies on another or on the page’s own words', JSON.stringify(c));
  const said = await page.evaluate(() => [...document.querySelectorAll('.layer-street-names text')].map((t) => t.textContent));
  ok(said.includes('London') && !said.includes('Lambeth town'), 'where two names want one place the larger has it', said.join(', '));

  // The council labels say a name already: the place name under one makes way, and comes back with the labels off.
  const press = () => page.click('.layer-toggle[data-layer="labels"]');
  await press();
  await page.waitForTimeout(400);
  c = await crowded(page);
  ok(c.n >= 1 && !c.out.length, 'no name lies on a council label', JSON.stringify(c));
  await press();
  await page.waitForFunction((n) => document.querySelectorAll('.layer-street-names text').length === n, said.length, { timeout: 4000 }).catch(() => {});
  ok((await seen(page)).names === said.length, 'and each comes back when the labels go');

  // Close up: the finest level, in place; sizes held; a press reaches the council.
  const sizes = () =>
    page.evaluate(() => {
      const px = (e) => parseFloat(getComputedStyle(e).strokeWidth) * d3.zoomTransform(document.getElementById('map-svg')).k;
      return {
        outline: px(document.querySelector('.borough')),
        path: px(document.querySelector('.layer-paths path')),
        road: px(document.querySelector('.layer-defra-road path')),
        airport: document.querySelector('.layer-airports text').getBoundingClientRect().height,
        name: document.querySelector('.layer-street-names text').getBoundingClientRect().height,
      };
    });
  await page.click('.layer-toggle[data-layer="defra-road"]');
  await page.waitForSelector('.layer-defra-road path', { state: 'attached' });
  await goTo(page, -0.2863, 51.4776, 8);
  await settled(page);
  const mid = await sizes();
  await goTo(page, -0.2863, 51.4776, 26);
  ok(await settled(page), 'close up, one level is left once it has loaded');
  const near = await sizes();
  const same = (k) => Math.abs(mid[k] - near[k]) / mid[k] < 0.05;
  ok(Object.keys(mid).every(same), 'lines, marks and names keep one size close up', JSON.stringify({ mid, near }));
  ok(near.outline < 2 && near.name < 30, 'and it is a readable one', JSON.stringify(near));
  at = await misplaced(page);
  ok(at.n > 6 && at.worst < 0.6, 'close up, every picture still lies on its own ground', JSON.stringify(at));
  const close = await page.evaluate(() => [document.querySelector('.layer-streets > g').dataset.level, [...document.querySelectorAll('.layer-street-names text')].map((t) => t.textContent).join()]);
  ok(close[0] === '14' && close[1].includes('Kew Gardens station'), 'the finest streets, and the names only seen close up', close.join(' '));
  const box = await page.evaluate(() => {
    const b = document.getElementById('map-svg').getBoundingClientRect();
    return [b.left + b.width / 2 + 40, b.top + b.height / 2 + 40];
  });
  await page.mouse.click(...box);
  const picked = await page.waitForFunction(() => typeof selectedBorough !== 'undefined' && selectedBorough, null, { timeout: 5000 }).then((h) => h.jsonValue(), () => null);
  ok(/Richmond/.test(JSON.stringify(picked)), 'a press on a street opens its council', JSON.stringify(picked));

  // The next city starts whole, with its own streets; New York keeps its outlines; coming back brings the streets back.
  await page.evaluate(() => switchCity('leicester'));
  await page.waitForFunction(() => currentCity === 'leicester' && document.querySelector('.layer-labels'), null, { timeout: 15000 });
  ok((await page.evaluate(() => d3.zoomTransform(document.getElementById('map-svg')).k)) <= 8, 'another city starts whole');
  await settled(page);
  at = await misplaced(page);
  ok(at.n > 6 && at.worst < 0.6, 'and on its own ground', JSON.stringify(at));
  await page.evaluate(() => switchCity('nyc'));
  await page.waitForFunction(() => currentCity === 'nyc' && document.querySelector('.layer-labels') && !document.querySelector('.layer-streets'), null, { timeout: 15000 }).catch(() => {});
  s = await seen(page);
  ok(!s.pictures && !s.names && !CLEAR.test(s.fill) && s.closest === 8, 'New York keeps its outlines', JSON.stringify(s));
  await page.evaluate(() => switchCity('london'));
  await page.waitForFunction(() => currentCity === 'london' && document.querySelector('.layer-streets image'), null, { timeout: 15000 }).catch(() => {});
  ok((await seen(page)).pictures > 6, 'and London has its streets again');
  ok(page.asked.length > 20 && page.asked.every((u) => u.startsWith(`${BASE}/streets/`)), 'every street is asked of this site', page.asked.find((u) => !u.startsWith(BASE)));
  ok(!page.said.length, 'no script error', page.said.join(' | '));
  await page.context().close();
}

async function phone() {
  const page = await open({ width: 390, height: 844, phone: true });
  ok(await settled(page), 'phone: London opens with its streets');
  const at = await misplaced(page);
  ok(at.n > 3 && at.worst < 0.6, 'phone: every picture lies on its own ground', JSON.stringify(at));
  const c = await crowded(page);
  ok(c.n >= 1 && !c.out.length, 'phone: no name lies on another or under a button', JSON.stringify(c));
  await page.tap('.legend-toggle');
  ok((await seen(page)).legend, 'phone: the opened legend carries the credit');
  const fits = await page.evaluate(() => {
    const b = document.getElementById('legend-os').getBoundingClientRect();
    const l = document.getElementById('map-legend').getBoundingClientRect();
    return b.left >= 0 && b.right <= innerWidth && l.top >= 0;
  });
  ok(fits, 'phone: and it fits the screen');
  ok(!page.said.length, 'phone: no script error', page.said.join(' | '));
  await page.context().close();
}

const KEW = [-0.2863, 51.4776];
/** Close up on a phone: the street pressed stays in sight under the answer, and what is in the middle stays there. */
async function phoneCloseUp() {
  const page = await open({ width: 390, height: 844, phone: true });
  await settled(page);
  /** Do something to the box; the ground that was in the middle of the screen must still be near it, at the same size. */
  const keeps = async (name, act) => {
    await goTo(page, ...KEW, 40);
    await redrawn(page);
    const was = await spot(page, ...KEW);
    await act();
    await redrawn(page);
    const now = await spot(page, ...KEW);
    const view = page.viewportSize();
    const middle = Math.hypot(now.x - view.width / 2, now.y - view.height / 2);
    ok(middle < 160 && Math.abs(now.metres / was.metres - 1) < 0.02, `phone: ${name} keeps the street in the middle`, JSON.stringify({ was, now, middle }));
  };
  // Before any answer: closing one leaves the fit it had, which is by chance the fit of this shorter screen.
  await keeps('a browser bar', () => page.setViewportSize({ width: 390, height: 788 }));
  await keeps('the browser bar gone', () => page.setViewportSize({ width: 390, height: 844 }));

  await goTo(page, ...KEW, 40);
  await settled(page);
  const from = await spot(page, ...KEW);
  await page.touchscreen.tap(from.x, from.y + (await page.evaluate(() => document.getElementById('map-svg').getBoundingClientRect().top)));
  await page.waitForSelector('.answer-card', { timeout: 8000 });
  await redrawn(page);
  /** The strip of map over the answer, from the map's own corner. */
  const strip = () =>
    page.evaluate(() => {
      const box = document.getElementById('map-container').getBoundingClientRect();
      const strip = document.getElementById('map-strip').getBoundingClientRect();
      return { top: strip.top - box.top, bottom: strip.bottom - box.top, w: strip.width };
    });
  const inStrip = (at, s) => at.x > 0 && at.x < s.w && at.y > s.top && at.y < s.bottom;
  let at = await spot(page, ...KEW);
  let s = await strip();
  ok(inStrip(at, s), 'phone: the street pressed stays in sight over the answer', JSON.stringify({ at, s }));
  await page.click('#map-strip');
  await redrawn(page);
  await page.click('#answer-back');
  await redrawn(page);
  at = await spot(page, ...KEW);
  s = await strip();
  ok(inStrip(at, s), 'phone: and is there again after a look at the whole map', JSON.stringify({ at, s }));
  await page.click('#result-close');
  await redrawn(page);

  // Straight after closing the answer, whose fit is still the map's.
  const tab = (name) => page.evaluate((name) => setMobileView(name), name);
  await keeps('a look at Rankings', async () => {
    await tab('ranking');
    await redrawn(page);
    await tab('search');
  });
  await keeps('turning it on its side', () => page.setViewportSize({ width: 844, height: 390 }));
  await keeps('turning it back', () => page.setViewportSize({ width: 390, height: 844 }));
  ok(!page.said.length, 'phone, close up: no script error', page.said.join(' | '));
  await page.context().close();
}

/** On a desktop: a window dragged keeps the place, and a city still loading when it is dragged has its streets in place. */
async function dragged() {
  const page = await open();
  await settled(page);
  await goTo(page, ...KEW, 20);
  await redrawn(page);
  await page.setViewportSize({ width: 1266, height: 820 });
  await redrawn(page);
  const at = await spot(page, ...KEW);
  const box = await page.evaluate(() => [document.getElementById('map-container').clientWidth / 2, document.getElementById('map-container').clientHeight / 2]);
  ok(Math.hypot(at.x - box[0], at.y - box[1]) < 60, 'a window dragged keeps the street in the middle', JSON.stringify({ at, box }));

  let release;
  page.held = new Promise((r) => (release = r));
  page.hold = /manchester-boroughs/;
  await page.evaluate(() => void switchCity('manchester'));
  await page.evaluate(() => svg.call(zoom.translateBy, 12, 8)); // a short drag asks for this city's streets
  const early = await page.waitForSelector('.layer-streets image[data-done]', { state: 'attached', timeout: 6000 }).then(() => true, () => false);
  const drawn = await page.evaluate(() => !!document.querySelector('.borough'));
  await page.setViewportSize({ width: 1040, height: 700 });
  await redrawn(page);
  release();
  page.hold = null;
  await page.waitForFunction(() => currentCity === 'manchester' && document.querySelector('.borough'), null, { timeout: 15000 });
  await settled(page);
  const off = await misplaced(page);
  ok(early && !drawn && off.n > 3 && off.worst < 0.6, 'a window dragged while a city loads leaves no picture on other ground', JSON.stringify({ early, drawn, ...off }));
  const line = await edge(page);
  ok(line.off < 0.6, 'nor the line round what we cover', JSON.stringify(line));
  ok(line.order.indexOf('layer-coverage') === line.order.indexOf('layer-paths') - 1, 'which lies over the noise colours that came after it', line.order.join(' '));
  ok(!page.said.length, 'dragged: no script error', page.said.join(' | '));
  await page.context().close();
}

/** Pictures that stop coming give the outlines back; so does an index that failed once give streets at the next movement. */
async function comesAndGoes() {
  const page = await open();
  await settled(page);
  page.streets = (p) => (p.endsWith('.webp') ? [404, 'text/html', ''] : standard(p));
  await page.evaluate(() => switchCity('leicester'));
  await page.waitForFunction(() => currentCity === 'leicester' && document.querySelector('.borough'), null, { timeout: 15000 });
  await page.waitForTimeout(1500);
  let s = await seen(page);
  const gone = await edge(page);
  ok(!s.pictures && !s.names && !CLEAR.test(s.fill) && s.closest === 8 && !s.legend, 'pictures that stop coming give the outlines back', JSON.stringify(s));
  ok(!gone.drawn && !gone.key, 'and take the line and its key with them', JSON.stringify(gone));
  page.streets = null;
  await page.evaluate(() => svg.call(zoom.scaleBy, 1.2));
  await page.waitForSelector('.layer-streets image[data-done]', { state: 'attached', timeout: 8000 }).catch(() => {});
  s = await seen(page);
  ok(s.pictures > 3 && CLEAR.test(s.fill) && s.closest > 20, 'and the next movement brings the streets', JSON.stringify(s));
  await page.context().close();

  let first = true;
  const again = await open({
    streets: (p) => {
      if (p !== 'index.json' || !first) return standard(p);
      first = false;
      return null;
    },
  });
  await again.waitForTimeout(800);
  const none = (await seen(again)).pictures;
  await again.evaluate(() => svg.call(zoom.scaleBy, 1.2));
  await settled(again);
  s = await seen(again);
  ok(!none && s.pictures > 3, 'an index lost once is asked for again', JSON.stringify({ none, ...s }));
  await again.context().close();
}

/** A search, as a visitor makes one, until its answer is up and the map has come to rest. */
async function search(page, text) {
  await page.fill('#search-input', text);
  await page.press('#search-input', 'Enter');
  await page.waitForFunction((want) => panelSubject.kind === 'postcode' && [panelSubject.analysis.postcode, panelSubject.analysis.label].includes(want) && document.querySelector('.answer-card'), text, { timeout: 15000 });
  await redrawn(page);
}
const view = (page) => page.evaluate(() => String(d3.zoomTransform(document.getElementById('map-svg'))));
const at = (path) => [PLACES[path].longitude, PLACES[path].latitude];
/** How much of the map's width or height, whichever is more, a council takes up, and whether all of it is in sight. */
const councilSeen = (page, name) =>
  page.evaluate((name) => {
    const box = document.getElementById('map-svg').getBoundingClientRect();
    const b = [...document.querySelectorAll('.borough')].find((e) => matchBorough(getName(d3.select(e).datum()))?.name === name).getBoundingClientRect();
    return { whole: b.left >= box.left && b.right <= box.right && b.top >= box.top && b.bottom <= box.bottom, takes: Math.max(b.width / box.width, b.height / box.height) };
  }, name);

/** A search brings the map to the streets round the place; the next thing asked for is not lost off the edge. */
async function searched() {
  const page = await open();
  await settled(page);
  await search(page, 'TW9 3PZ');
  await settled(page);
  let s = await spot(page, ...at('/postcodes/TW93PZ'));
  const box = await page.evaluate(() => [document.getElementById('map-svg').clientWidth, document.getElementById('map-svg').clientHeight]);
  ok(s.metres > 5 && s.metres < 7.5, 'a postcode searched: the map comes in to its streets', JSON.stringify(s));
  ok(Math.abs(s.x - box[0] / 2) < 3 && Math.abs(s.y - box[1] / 2) < 3, 'with the postcode in the middle', JSON.stringify(s));
  const glow = await page.evaluate(() => [...document.querySelectorAll('.noise-overlay')].map((e) => getComputedStyle(e).display).join());
  ok(glow === 'none', "and the council's glow does not lie over the noise colours there", glow);
  // The council's edge: round a place searched, light and broken; the answer itself, heavy and whole (2026-12-31).
  const councilEdge = () =>
    page.evaluate(() => {
      const paths = [...document.querySelectorAll('.layer-selection path')];
      const style = getComputedStyle(paths[0]);
      return { n: paths.length, broken: style.strokeDasharray !== 'none', wide: parseFloat(style.strokeWidth) * d3.zoomTransform(document.getElementById('map-svg')).k };
    });
  let rim = await councilEdge();
  const line = (await edge(page)).width;
  ok(rim.n === 1 && rim.broken && rim.wide < line * 0.95, "the edge of its council is broken, and lighter than the line round what we cover", JSON.stringify({ ...rim, line }));
  await page.setViewportSize({ width: 1300, height: 860 });
  await redrawn(page);
  rim = await councilEdge();
  ok(rim.n === 1 && rim.broken, 'and stays so when the map is drawn again', JSON.stringify(rim));
  await page.setViewportSize({ width: 1366, height: 900 });
  await redrawn(page);

  let was = await view(page);
  await search(page, 'TW9 3AB');
  s = await spot(page, ...at('/postcodes/TW93AB'));
  ok((await view(page)) === was && s.x > 0 && s.x < box[0], 'one down the road: the map stays and the pin moves', JSON.stringify(s));

  await page.evaluate(() => svg.call(zoom.transform, d3.zoomIdentity));
  await search(page, 'TW9');
  s = await spot(page, ...at('/outcodes/TW9'));
  ok(s.metres > 10 && s.metres < 15, 'a whole district: twice the ground', JSON.stringify(s));

  await search(page, 'TW9 3PZ');
  await page.evaluate(() => selectBoroughByName('Barnet'));
  await redrawn(page);
  const c = await councilSeen(page, 'Barnet');
  ok(c.whole && c.takes > 0.5, 'a council chosen by name after it: the whole of it', JSON.stringify(c));
  rim = await councilEdge();
  ok(rim.n === 1 && !rim.broken && rim.wide > 2.2, 'its edge heavy and whole: it is the answer', JSON.stringify(rim));
  // And pressed on the map after a search: London's councils and every other city's each have their own press.
  const pressedAfter = async (postcode, city) => {
    await search(page, postcode);
    await page.waitForFunction((c) => currentCity === c, city, { timeout: 15000 }).catch(() => {});
    await redrawn(page);
    const before = await councilEdge();
    const [lon, lat] = at(`/postcodes/${postcode.replace(' ', '')}`);
    await press(page, [lon + 0.004, lat]);
    const after = await councilEdge();
    ok(before.broken && after.n === 1 && !after.broken, `${city}: broken round a postcode, whole once its council is pressed`, JSON.stringify({ before, after }));
  };
  await pressedAfter('TW9 3PZ', 'london');
  await goTo(page, ...KEW, 6);
  await page.evaluate(() => selectBoroughByName('Croydon'));
  await redrawn(page);
  s = await spot(page, -0.0868, 51.3548); // the middle of Croydon
  ok(s.k === 6 && s.x > 0 && s.x < box[0] && s.y > 0 && s.y < box[1], "but from a zoom of the visitor's own, brought into view at that zoom", JSON.stringify(s));

  await search(page, 'M20 2RN');
  await page.waitForFunction(() => currentCity === 'manchester', null, { timeout: 15000 }).catch(() => {});
  await redrawn(page);
  s = await spot(page, ...at('/postcodes/M202RN'));
  ok(s.metres > 5 && s.metres < 7.5 && Math.abs(s.x - box[0] / 2) < 3, 'a postcode in another city: that city, and its streets', JSON.stringify(s));
  await pressedAfter('M20 2RN', 'manchester');
  await page.evaluate(() => switchCity('leicester'));
  await redrawn(page);
  was = await view(page);
  ok(was === 'translate(0,0) scale(1)', 'and the next city chosen starts whole', was);
  ok(!page.said.length, 'searched: no script error', page.said.join(' | '));
  await page.context().close();
}

async function searchedOnAPhone() {
  const page = await open({ width: 390, height: 844, phone: true });
  await settled(page);
  await search(page, 'TW9 3PZ');
  await redrawn(page);
  const s = await spot(page, ...at('/postcodes/TW93PZ'));
  const strip = await page.evaluate(() => answerStripBand(document.getElementById('map-container')));
  ok(s.metres > 5 && s.metres < 7.5, 'phone: a postcode searched comes in to its streets', JSON.stringify(s));
  ok(Math.abs(s.x - 195) < 3 && Math.abs(s.y - (strip[0] + strip[1]) / 2) < 6, 'phone: in the middle of the strip', JSON.stringify({ s, strip }));
  await page.evaluate(() => setMobileView('saved'));
  await page.waitForTimeout(400);
  await page.evaluate(() => void triggerSearch('TW9 3PZ')); // what a row there does; the answer brings its own tab
  await page.waitForTimeout(1500);
  const again = await landed(page, '/postcodes/TW93PZ');
  ok(again.ok, 'phone: the same place opened again from Saved is in the strip, not under the card', JSON.stringify(again));
  await page.click('#result-close');
  await page.evaluate(() => switchCity('leicester'));
  await redrawn(page);
  const was = await view(page);
  ok(was === 'translate(0,0) scale(1)', 'phone: and the next city chosen starts whole', was);
  ok(!page.said.length, 'searched on a phone: no script error', page.said.join(' | '));
  await page.context().close();
}

/** The place in the middle of what is seen of the map, street by street: a strip on an upright phone; on its side, the column under the search. */
const landed = (page, path) =>
  page.evaluate(([lon, lat]) => {
    const box = document.getElementById('map-container');
    const strip = answerStripBand(box) || [(answerBesideMap(box) && overlayBand(box, box.clientHeight)?.[0]) || 0, box.clientHeight];
    const t = d3.zoomTransform(document.getElementById('map-svg'));
    const [x, y] = t.apply(projection([lon, lat]));
    const metres = (6371000 * Math.cos((lat * Math.PI) / 180)) / (projection.scale() * t.k);
    return { ok: metres > 5 && metres < 7.5 && Math.abs(x - box.clientWidth / 2) < 6 && Math.abs(y - (strip[0] + strip[1]) / 2) < 8, x, y, metres, w: box.clientWidth, strip };
  }, at(path));
/** Everything above lands in one frame (reduced motion). These ask what a redraw, a turn or a choice does to a map on its way: the review of 2026-12-31 found each with every check above green. */
async function onItsWay() {
  const kew = '/postcodes/TW93PZ';
  const go = async (page, text) => {
    await page.fill('#search-input', text);
    await page.press('#search-input', 'Enter');
  };
  const flying = (page) => page.waitForFunction(() => d3.zoomTransform(document.getElementById('map-svg')).k > 3, null, { timeout: 15000, polling: 20 });
  /** Flights three times as long, so that "midway" is a second wide and not a fraction of one. */
  const slowly = (page) => page.evaluate(() => { window.motionMs = (ms) => ms * 3; });
  const rest = (page) => page.waitForTimeout(2200);
  let s;
  const upright = async () => {
    const page = await open({ width: 390, height: 844, phone: true, motion: true });
    await settled(page);
    await go(page, 'TW9 3PZ');
    await rest(page);
    s = await landed(page, kew);
    ok(s.ok, 'phone, in motion: a postcode lands in the middle of the strip', JSON.stringify(s));
    await page.evaluate(() => setMobileView('saved'));
    await page.waitForTimeout(400);
    await page.evaluate(() => void triggerSearch('TW9 3PZ')); // what a row there does; the answer brings its own tab
    await rest(page);
    s = await landed(page, kew);
    ok(s.ok, 'the same place opened again from Saved: in the strip, not under the card', JSON.stringify(s));
    for (const name of ['Camden', 'Enfield']) {
      await go(page, 'TW9 3PZ');
      await rest(page);
      await go(page, name);
      await rest(page);
      const c = await page.evaluate((name) => {
        const [top, bottom] = answerStripBand(document.getElementById('map-container'));
        const b = [...document.querySelectorAll('.borough')].find((e) => matchBorough(getName(d3.select(e).datum()))?.name === name).getBoundingClientRect();
        return { top: b.top - top, bottom: bottom - b.bottom, w: b.width };
      }, name);
      ok(c.top > -2 && c.bottom > -2 && c.w <= 390, `phone, in motion: ${name} typed after a postcode is shown whole`, JSON.stringify(c));
    }
    ok(!page.said.length, 'phone, in motion: no script error', page.said.join(' | '));
    await page.context().close();
  };
  // The card can land, and the map be drawn again, at any moment of the flight.
  const redrawnMidway = async () => {
    const page = await open({ width: 390, height: 844, phone: true, motion: true });
    await settled(page);
    await slowly(page);
    await page.evaluate(() => {
      const real = window.ensureAircraftQuiet;
      window.ensureAircraftQuiet = async (...a) => (await Promise.all([real(...a), new Promise((r) => setTimeout(r, 1450))]))[0];
    });
    await go(page, 'TW9 3PZ');
    await rest(page);
    await rest(page);
    s = await landed(page, kew);
    ok(s.ok, 'phone, in motion: a card that lands midway does not stop it short', JSON.stringify(s));
    await page.context().close();
  };
  const onItsSide = async () => {
    const page = await open({ width: 844, height: 390, phone: true, motion: true });
    await settled(page);
    await go(page, 'TW9 3PZ');
    await rest(page);
    await go(page, 'M20 2RN');
    await page.waitForFunction(() => currentCity === 'manchester', null, { timeout: 15000 }).catch(() => {});
    await rest(page);
    s = await landed(page, '/postcodes/M202RN');
    ok(s.ok, "phone on its side, an answer open: another city's postcode is in the column of map", JSON.stringify(s));
    await page.context().close();
  };
  const turnedMidway = async () => {
    const page = await open({ width: 390, height: 844, phone: true, motion: true });
    await settled(page);
    await slowly(page);
    await go(page, 'TW9 3PZ');
    await flying(page); // after the card's own redraw, which would send it again by itself
    await page.setViewportSize({ width: 844, height: 390 });
    await rest(page);
    await rest(page);
    s = await landed(page, kew);
    ok(s.ok, 'a phone turned while the map is on its way: it arrives', JSON.stringify(s));
    await page.context().close();
  };
  const lateForACouncil = async () => {
    let release;
    const page = await open({ motion: true, query: '?postcode=TW9+3PZ', hold: [/streets\/index\.json/, new Promise((r) => (release = r))] });
    await page.waitForFunction(() => panelSubject.kind === 'postcode' && document.querySelector('.answer-card'), null, { timeout: 15000 });
    await rest(page);
    await go(page, 'Camden');
    await page.waitForFunction(() => panelSubject.kind === 'borough', null, { timeout: 15000 });
    await rest(page);
    const was = await view(page);
    release();
    await settled(page);
    await rest(page);
    ok((await view(page)) === was, 'streets that come late do not leave the council chosen meanwhile', `${was} ${await view(page)}`);
    await page.context().close();
  };
  // London's streets up, and none for the next city: the search was aimed before that was known.
  const noneThere = async () => {
    const page = await open({ motion: true });
    await settled(page);
    let fail;
    page.held2 = new Promise((r) => (fail = r));
    page.hold2 = /streets\/.*\.webp$/;
    page.streets = (p) => (p.endsWith('.webp') ? [404, 'text/html', ''] : standard(p));
    await go(page, 'M20 2RN');
    await page.waitForFunction(() => currentCity === 'manchester' && flyingTo, null, { timeout: 15000, polling: 20 });
    fail();
    await rest(page);
    const k = (await spot(page, ...at('/postcodes/M202RN'))).k;
    ok(k === 2, 'a city whose streets do not come: the search stops where it did before there were any', String(k));
    await page.context().close();
  };
  const chosenMidway = async () => {
    const page = await open({ motion: true });
    await settled(page);
    await go(page, 'TW9 3PZ');
    await flying(page);
    await page.evaluate(() => selectBoroughByName('Barnet'));
    await rest(page);
    const c = await councilSeen(page, 'Barnet');
    ok(c.whole && c.takes > 0.5, 'a council chosen while the map is on its way to a postcode: the council, whole', JSON.stringify(c));
    await page.context().close();
  };
  await Promise.all([upright(), redrawnMidway(), chosenMidway(), onItsSide(), turnedMidway(), lateForACouncil(), noneThere()]);
}

/** An answer opened by a link comes before the streets: they bring it close when they come, unless it has been moved. */
async function streetsComeLate() {
  for (const moved of [false, true]) {
    let release;
    const page = await open({ query: '?postcode=TW9+3PZ', hold: [/streets\/index\.json/, new Promise((r) => (release = r))] });
    await page.waitForFunction(() => panelSubject.kind === 'postcode' && document.querySelector('.answer-card'), null, { timeout: 15000 });
    await redrawn(page);
    const early = await page.evaluate(() => d3.zoomTransform(document.getElementById('map-svg')).k);
    if (moved) {
      await page.mouse.move(500, 500);
      await page.mouse.wheel(0, 150);
      await page.waitForTimeout(300);
    }
    const was = await view(page);
    release();
    await settled(page);
    await redrawn(page);
    const s = await spot(page, ...at('/postcodes/TW93PZ'));
    if (moved) ok((await view(page)) === was, 'streets that come late leave a map the visitor has moved', `${was} ${await view(page)}`);
    else ok(early === 2 && s.metres > 5 && s.metres < 7.5, 'streets that come after the answer bring it close', JSON.stringify({ early, ...s }));
    await page.context().close();
  }
}

/**
 * A postcode searched in a city whose outlines are still on their way, on a phone: they change the fit when they land, and
 * the place had moved 2.4 km from the strip (review, 2026-12-31). Landing after the flight, and in the middle of it.
 */
async function searchBeforeOutlines() {
  for (const when of ['after the flight', 'during it']) {
    const page = await open({ width: 390, height: 844, phone: true, motion: true });
    await settled(page);
    let land;
    page.held2 = new Promise((r) => (land = r));
    page.hold2 = /manchester-boroughs/;
    await page.evaluate(() => void switchCity('manchester'));
    await page.fill('#search-input', 'M20 2RN');
    await page.press('#search-input', 'Enter');
    await page.waitForFunction(() => panelSubject.kind === 'postcode' && document.querySelector('.answer-card'), null, { timeout: 15000 });
    await page.waitForTimeout(when === 'during it' ? 250 : 2500);
    const waiting = await page.evaluate(() => document.querySelectorAll('.borough').length);
    land();
    await page.waitForFunction(() => document.querySelectorAll('.borough').length === 10, null, { timeout: 15000 });
    await page.waitForTimeout(2500);
    const s = await spot(page, ...at('/postcodes/M202RN'));
    const drawn = await page.evaluate(() => {
      const map = document.getElementById('map-svg').getBoundingClientRect();
      const pin = [...document.querySelectorAll('.postcode-pin')].map((p) => p.getBoundingClientRect()).map((b) => [b.x + b.width / 2 - map.x, b.y + b.height / 2 - map.y]);
      return { strip: answerStripBand(document.getElementById('map-container')), pin, edge: document.querySelectorAll('.layer-selection path').length };
    });
    const [top, bottom] = drawn.strip || [0, 0];
    const said = `outlines landing ${when}`;
    ok(waiting === 0 && s.metres < 7.5 && Math.abs(s.x - 195) < 6 && Math.abs(s.y - (top + bottom) / 2) < 15, `${said}: the postcode searched is still in the strip, close in`, JSON.stringify({ waiting, ...s, ...drawn }));
    ok(drawn.pin.length === 1 && Math.hypot(drawn.pin[0][0] - s.x, drawn.pin[0][1] - s.y) < 6 && drawn.edge === 1, `${said}: with its pin on it and its council's edge`, JSON.stringify({ ...s, ...drawn }));
    await page.context().close();
  }
}

/** A city chosen while the last one's files are on their way: the map is empty when they land (found by borough-score-parity). */
async function leftMidway() {
  let release;
  const page = await open({ hold: [/covered\.json/, new Promise((r) => (release = r))] });
  await page.waitForSelector('.layer-streets image[data-done]', { state: 'attached', timeout: 8000 });
  await page.waitForTimeout(300);
  let draw;
  page.held2 = new Promise((r) => (draw = r));
  page.hold2 = /manchester-boroughs/;
  // The map is empty from the choice until its own streets are asked for, 120 ms after: that wait is made long enough to see.
  await page.evaluate(() => {
    const real = window.setTimeout;
    window.setTimeout = (f, ms, ...rest) => real(f, ms === 120 ? 1500 : ms, ...rest);
    switchCity('manchester');
  });
  release();
  await page.waitForTimeout(600);
  const left = await page.evaluate(() => ['.layer-streets', '.layer-street-names', '.layer-coverage'].filter((c) => document.querySelector(c)).join());
  ok(!left && !page.said.length, 'files for a city already left draw nothing', JSON.stringify({ left, said: page.said }));
  draw();
  await page.waitForFunction(() => document.querySelector('.layer-coverage') && document.querySelector('.borough'), null, { timeout: 15000 }).catch(() => {});
  ok((await edge(page)).drawn, 'and the city chosen has its streets and its line');
  await page.context().close();
}

/** What we cover, and what we don't. */
async function covered() {
  const page = await open();
  await settled(page);
  let e = await edge(page);
  ok(e.outside && !e.inside, 'the ground we do not cover is pale, and what we cover is not', JSON.stringify(e));
  ok(e.off < 0.6, 'the line lies on its own ground', String(e.off));
  const under = (a, b) => e.order.indexOf(a) >= 0 && e.order.indexOf(a) < e.order.indexOf(b);
  ok(e.order[1] === 'layer-uncovered' && under('layer-uncovered', 'layer-defra-aircraft'), 'the pale ground lies under the noise colours, which keep their own', e.order.join(' '));
  ok(under('layer-defra-aircraft', 'layer-coverage') && under('layer-coverage', 'layer-paths'), 'the line lies over them and under the flight paths', e.order.join(' '));
  ok(e.paths === 'pale pale is-line is-line', 'the line is one path a ring, so what is off the screen costs nothing, dark over pale', e.paths);
  ok(e.key, 'the legend says what the line and the pale ground mean');
  ok(e.names.Hertford && e.names.Hertford !== e.names.London, 'a place outside is named more quietly', JSON.stringify(e.names));

  await press(page, OUTSIDE);
  e = await edge(page);
  ok(/Not covered yet/.test(e.card), 'a press outside says it is not covered yet', String(e.card));
  const link = await page.evaluate(() => document.querySelector('#outside-card a').getAttribute('href'));
  ok(link === '/area/', 'and links to the places that are', link);
  ok(!(await page.evaluate(() => selectedBorough)), 'and opens no council');
  await page.click('#outside-card .pc-close');
  ok(!(await edge(page)).card, 'its close button closes it');
  await press(page, OUTSIDE);
  await press(page, INSIDE);
  ok(!(await edge(page)).card && (await page.evaluate(() => !!selectedBorough)), 'a press inside opens the council and takes the card away');

  const wide = async (k) => {
    await goTo(page, -0.49, 51.45, k);
    await settled(page);
    return (await edge(page)).width;
  };
  const [mid, near] = [await wide(8), await wide(26)];
  ok(mid > 1 && Math.abs(near / mid - 1) < 0.05, 'the line keeps one width close up', `${mid} ${near}`);
  await page.setViewportSize({ width: 1100, height: 760 });
  await redrawn(page);
  await settled(page);
  e = await edge(page);
  ok(e.off < 0.6 * 26 && e.outside && !e.inside, 'a window dragged leaves the line on its own ground', JSON.stringify({ off: e.off }));

  await press(page, [-0.5, 51.45]);
  ok((await edge(page)).card, 'close up, a press just past the line is outside it');
  await page.evaluate(() => switchCity('nyc'));
  await page.waitForFunction(() => currentCity === 'nyc' && document.querySelector('.layer-labels') && !document.querySelector('.layer-streets'), null, { timeout: 15000 }).catch(() => {});
  e = await edge(page);
  ok(!e.drawn && !e.key && !e.card, 'New York has no line, no key and no card', JSON.stringify(e));
  ok(!page.said.length, 'covered: no script error', page.said.join(' | '));
  await page.context().close();
}

/** Its file missing: the streets stay, and nobody is told a place is not covered. */
async function edgeMissing() {
  const page = await open({ streets: (p) => (p.endsWith('covered.json') ? [404, 'text/html', ''] : standard(p)) });
  await settled(page);
  await press(page, OUTSIDE);
  let e = await edge(page);
  const s = await seen(page);
  ok(s.pictures > 6 && s.names > 2 && !e.drawn && !e.key && !e.card, 'no file for the line: the streets stay, and no place is called uncovered', JSON.stringify({ ...s, ...e }));
  page.streets = standard;
  await page.evaluate(() => svg.call(zoom.scaleBy, 1.1));
  await page.waitForSelector('.layer-coverage', { state: 'attached', timeout: 8000 }).catch(() => {});
  e = await edge(page);
  ok(e.drawn && e.key, 'and the next movement brings the line');
  await page.context().close();
}

async function edgeOnAPhone() {
  const page = await open({ width: 390, height: 844, phone: true });
  await settled(page);
  await press(page, OUTSIDE_NORTH);
  const card = await page.evaluate(() => {
    const c = document.getElementById('outside-card').getBoundingClientRect();
    const x = document.querySelector('#outside-card .pc-close').getBoundingClientRect();
    return { on: c.width > 0 && c.left >= 0 && c.right <= innerWidth, hit: !!document.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2)?.closest('.pc-close') };
  });
  ok(card.on && card.hit, 'phone: a tap outside says so, whole, with a close a finger can press', JSON.stringify(card));
  await page.tap('#outside-card .pc-close');
  await page.tap('.legend-toggle');
  const key = await page.evaluate(() => {
    const l = document.getElementById('map-legend').getBoundingClientRect();
    return [...document.querySelectorAll('#legend-covered span')].map((s) => {
      const b = s.getBoundingClientRect();
      return { lines: Math.round(b.height / parseFloat(getComputedStyle(s).fontSize) / 1.2), in: b.width > 0 && b.right <= l.right };
    });
  });
  ok(key.length === 2 && key.every((s) => s.in && s.lines === 1), 'phone: each half of the key is on one line', JSON.stringify(key));
  await page.context().close();
}

/**
 * Where the "Not covered yet" card stands, asked of presses all over the ground outside: never over a control, never over the
 * place pressed, and beside it where there is room. A council pressed with no position (a script's press: 0, 0)
 * is a council we cover, and at 1280x800 the card had said otherwise, over the title and the city buttons.
 */
async function cardKeepsClear(width, height, phone) {
  const at = `${width}x${height}:`;
  const page = await open({ width, height, phone });
  await settled(page);
  const s = await page.evaluate(async () => {
    const host = document.getElementById('map-container');
    const card = document.getElementById('outside-card');
    const box = host.getBoundingClientRect();
    const tick = () => new Promise((r) => setTimeout(r));
    const out = { shown: 0, over: {}, onPress: 0, off: 0, far: [] };
    for (let y = box.top + 10; y < box.bottom; y += 32) {
      for (let x = box.left + 10; x < box.right; x += 32) {
        const el = document.elementFromPoint(x, y);
        if (!el?.closest('#map-svg') || el.closest('path.borough')) continue;
        hideMapCards();
        el.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
        await tick();
        if (card.hidden) continue;
        out.shown++;
        const k = card.getBoundingClientRect();
        for (const c of host.querySelectorAll('button, a, input, summary')) {
          const r = c.getBoundingClientRect();
          if (c.closest('.planes-card') || r.width < 2 || getComputedStyle(c).visibility === 'hidden') continue;
          if (r.left < k.right && r.right > k.left && r.top < k.bottom && r.bottom > k.top) out.over[(c.innerText || c.ariaLabel || c.id).trim().slice(0, 20)] = [x, y].map(Math.round);
        }
        if (x > k.left && x < k.right && y > k.top && y < k.bottom) out.onPress++;
        if (k.left < box.left || k.right > box.right || k.top < box.top || k.bottom > box.bottom) out.off++;
        out.far.push(Math.round(Math.hypot(Math.max(k.left - x, 0, x - k.right), Math.max(k.top - y, 0, y - k.bottom))));
      }
    }
    // A quarter, not half: at 1280 many presses are in the gaps between the controls, where nothing beside them is free.
    out.quarter = out.far.sort((a, b) => a - b)[out.far.length >> 2];
    delete out.far;
    hideMapCards();
    document.querySelector('path.borough').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await tick();
    out.council = !!selectedBorough && card.hidden;
    return out;
  });
  ok(s.shown > 40 && !Object.keys(s.over).length, `${at} the card never stands over a control`, JSON.stringify(s));
  ok(!s.onPress && !s.off, `${at} nor over the place pressed, nor past the map`, JSON.stringify(s));
  ok(s.quarter < 20, `${at} and it is beside the press where there is room`, String(s.quarter));
  ok(s.council, `${at} a council pressed with no position is never called uncovered`);
  await page.context().close();
}

async function without(name, streets) {
  const page = await open({ streets });
  await page.waitForTimeout(1500);
  const s = await seen(page);
  ok(!s.pictures && !s.names && !CLEAR.test(s.fill) && s.closest === 8 && !s.legend, `${name}: the outlines as they were`, JSON.stringify(s));
  if (name === 'no index') {
    await search(page, 'TW9 3PZ');
    const { k } = await spot(page, ...at('/postcodes/TW93PZ'));
    ok(k === 2, `${name}: and a search comes no closer than it did`, String(k));
  }
  ok(!page.said.length, `${name}: no script error`, page.said.join(' | '));
  await page.context().close();
}

async function finerFails() {
  const page = await open({ streets: (p) => (/^test-1\/1[2-4]\//.test(p) ? [404, 'text/html', ''] : standard(p)) });
  await settled(page);
  await goTo(page, -0.2863, 51.4776, 8);
  await page.waitForTimeout(1200);
  const left = await page.evaluate(() => document.querySelectorAll('.layer-streets image').length);
  ok(left > 0 && CLEAR.test((await seen(page)).fill), 'a finer level that does not load leaves the last one up', String(left));
  await page.context().close();
}

try {
  await Promise.all([
    desktop(),
    phone(),
    finerFails(),
    phoneCloseUp(),
    dragged(),
    comesAndGoes(),
    searched(),
    searchedOnAPhone(),
    streetsComeLate(),
    leftMidway(),
    searchBeforeOutlines(),
    onItsWay(),
    covered(),
    edgeMissing(),
    edgeOnAPhone(),
    cardKeepsClear(1280, 800, false),
    cardKeepsClear(390, 844, true),
    cardKeepsClear(844, 390, true),
    without('no index', () => [404, 'text/html', 'Not found']),
    without('a page where the index should be', () => [200, 'text/html', '<!doctype html>']),
    without('no pictures', (p) => (p === 'index.json' ? standard(p) : [404, 'text/html', ''])),
    without('no network', () => null),
  ]);
} finally {
  await browser.close();
  server.close();
}
console.log(failures ? `FAIL: ${failures} of ${passed + failures}` : `OK: ${passed} checks`);
process.exit(failures ? 1 : 0);
