// A phone on its side: a MESSAGE stands beside the map as an answer does, and More is a sheet with every link in reach.
//
// WHY THIS EXISTS (2026-12-11, Bill's picks A and A, claude.ai/artifact/Sq2fUqboP7Wmjqb7RLvwJg). On the live site that
// day, at 568x320, a search for EX1 1HS showed one line of "Not covered yet" in a 62 px box, its card over Layers and
// "Score where I am"; and More, opened under the search card, showed 8 of its links: the rest lay behind the tab bar or
// below the screen, and the card covered Legend, locate and Layers. tests/sideways-answer.mjs measures an ANSWER only;
// tests/responsive.mjs asks whether a control can be pressed, not whether a message can be read, and reads More closed.
//
// WHAT IT ASSERTS, through the page and never through its CSS, at four sideways sizes:
//   - a message (NOT COVERED YET, NOT FOUND) has every line on screen and uncovered, nothing scrolled, the map beside it
//     with Legend in reach; Layers and locate are put away (not drawn), never left under the card; closing the message
//     gives the whole map back, with Layers;
//   - More, opened, shows every one of its links inside the screen and above the tab bar, each reached by a finger at its
//     centre, and so is its x; the map's controls are not drawn while it is open; x closes it, and Escape from a link
//     closes it, each putting the focus on More and the map back exactly where it was.
// And where it must NOT apply: upright (390x844, and 390x420 with a keyboard open) and a desktop.
//
// postcodes.io is stubbed with its real shape and every other off-site request aborted: no network.
//
//   node tests/sideways-more.mjs

import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.SIDEWAYS_MORE_PORT) || 8987; // another port for a run beside a preflight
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

// postcodes.io's real answer for EX1 1HS, trimmed to what the page reads (as tests/outside-coverage.mjs holds it).
const STUBS = {
  EX11HS: {
    postcode: 'EX1 1HS', latitude: 50.722209, longitude: -3.530574, admin_district: 'Exeter', admin_ward: "St David's",
    country: 'England', codes: { admin_district: 'E07000041' },
  },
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

async function visit([width, height]) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: width < 900, hasTouch: width < 900 });
  const page = await ctx.newPage();
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => {
    const m = route.request().url().match(/api\.postcodes\.io\/postcodes\/([A-Z0-9]+)$/i);
    if (m && STUBS[m[1].toUpperCase()]) {
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ status: 200, result: STUBS[m[1].toUpperCase()] }) });
    }
    return route.abort();
  });
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelectorAll('path.borough').length > 20 && typeof triggerSearch === 'function', null, { timeout: 30000 });
  return { ctx, page };
}

// Shared by every reading below: is this element drawn, inside the screen, and what a finger at its centre reaches?
const READERS = `
  window.__reach = (el, floor = innerHeight) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.top < 0 || r.left < 0 || r.bottom > floor + 0.5 || r.right > innerWidth + 0.5) return false;
    const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!t && (t === el || el.contains(t));
  };
  window.__drawn = (id) => {
    const el = document.getElementById(id);
    return !!el && el.checkVisibility({ visibilityProperty: true });
  };
`;

// 1. A message beside the map.
async function message(size, query, title) {
  const where = size.join('x');
  const { ctx, page } = await visit(size);
  await page.addScriptTag({ content: READERS });
  await page.evaluate((q) => triggerSearch(q), query);
  const said = await page
    .waitForFunction((t) => document.getElementById('sidebar-title').textContent.trim() === t, title, { timeout: 20000 })
    .then(() => true, () => false);
  check(where, `${query} says ${title} (reached)`, said);
  if (!said) return ctx.close();
  await page.waitForTimeout(700); // the map's box changes and the observer redraws in the next frame; the card settles
  const st = await page.evaluate(() => {
    const msg = document.querySelector('#sidebar-content .empty-state');
    const floor = document.getElementById('mobile-nav').getBoundingClientRect().top;
    // Every LINE of every paragraph, not the paragraph's box: a box can start on screen and end under the tab bar.
    const lines = [];
    for (const p of msg.querySelectorAll('p')) {
      const range = document.createRange();
      range.selectNodeContents(p);
      for (const r of range.getClientRects()) if (r.width > 1 && r.height > 1) lines.push({ p, r });
    }
    const cut = lines.filter(({ p, r }) => {
      if (r.top < 0 || r.bottom > floor + 0.5 || r.left < 0 || r.right > innerWidth + 0.5) return true;
      const t = document.elementFromPoint(r.left + Math.min(r.width / 2, 20), r.top + r.height / 2);
      return !t || !(t === p || p.contains(t));
    });
    const scrolled = [document.getElementById('tab-analysis'), document.getElementById('sidebar-content')].some((el) => el && el.scrollTop > 0);
    return {
      lines: lines.length,
      cut: cut.map(({ p }) => p.textContent.trim().slice(0, 40)),
      scrolled,
      mapRight: Math.round(document.getElementById('map-container').getBoundingClientRect().right),
      width: innerWidth,
      legend: window.__reach(document.getElementById('legend-toggle')),
      layers: window.__drawn('layers-trigger'),
      locate: window.__drawn('locate-me'),
    };
  });
  check(where, `${title}: every line of the message on screen, uncovered, nothing scrolled`, st.lines > 0 && !st.cut.length && !st.scrolled, st);
  check(where, `${title}: the map stands beside the message, not under it`, st.mapRight <= st.width * 0.45, st);
  check(where, `${title}: Legend is in reach; Layers and locate are put away, not left under the card`, st.legend && !st.layers && !st.locate, st);
  await page.locator('#result-close').click();
  const back = await page
    .waitForFunction(() => {
      const m = document.getElementById('map-container').getBoundingClientRect();
      return m.right >= innerWidth - 1 && window.__drawn('layers-trigger');
    }, null, { timeout: 5000 })
    .then(() => true, () => false);
  check(where, `${title}: closing it gives the whole map back, with Layers`, back);
  await ctx.close();
}

// 2. More, as a sheet.
async function more(size) {
  const where = size.join('x');
  const { ctx, page } = await visit(size);
  await page.addScriptTag({ content: READERS });
  const mapBox = () => page.evaluate(() => JSON.stringify(document.getElementById('map-container').getBoundingClientRect()));
  const before = await mapBox();
  await page.locator('.sheet-footer summary').click();
  await page.waitForTimeout(250);
  const st = await page.evaluate(() => {
    const floor = document.getElementById('mobile-nav').getBoundingClientRect().top;
    const links = [...document.querySelectorAll('.sheet-footer a')];
    return {
      links: links.length,
      out: links.filter((a) => !window.__reach(a, floor)).map((a) => a.textContent.trim()),
      x: window.__reach(document.querySelector('.sheet-footer .more-close'), floor),
      drawn: ['legend-toggle', 'locate-me', 'layers-trigger'].filter((id) => window.__drawn(id)),
    };
  });
  check(where, `More: every link (${st.links}) on screen above the tab bar, each in reach of a finger`, st.links >= 18 && !st.out.length, st.out);
  check(where, 'More: its x is in reach', st.x);
  check(where, "More: the map's controls are not drawn while it is open (hidden, not covered)", !st.drawn.length, st.drawn);
  if (!st.x) {
    // No x to press (the page before the sheet had none): its three ways out cannot be reached, so each is a failure,
    // said as one, rather than a click that waits out its timeout and stops the whole run.
    for (const what of ['x closes it', 'closing puts the map back', 'Escape from a link closes it']) check(where, `More: ${what} (not reached: no x)`, false);
    return ctx.close();
  }
  await page.locator('.sheet-footer .more-close').click();
  const shut = await page.evaluate(() => ({
    open: document.querySelector('.sheet-more').open,
    focus: document.activeElement === document.querySelector('.sheet-more > summary'),
    legend: window.__reach(document.getElementById('legend-toggle')),
  }));
  check(where, 'More: x closes it, the focus on More, Legend back in reach', !shut.open && shut.focus && shut.legend, shut);
  check(where, 'More: closing puts the map back exactly where it was', (await mapBox()) === before);
  await page.locator('.sheet-footer summary').click();
  await page.locator('.sheet-footer .more-links a').nth(4).focus();
  await page.keyboard.press('Escape');
  const esc = await page.evaluate(() => ({
    open: document.querySelector('.sheet-more').open,
    focus: document.activeElement === document.querySelector('.sheet-more > summary'),
  }));
  check(where, 'More: Escape from a link closes it, the focus on More', !esc.open && esc.focus, esc);
  await ctx.close();
}

// 3. Where it must not apply.
async function unchanged(size) {
  const where = size.join('x');
  const { ctx, page } = await visit(size);
  await page.addScriptTag({ content: READERS });
  const footerShown = await page.evaluate(() => document.querySelector('.sheet-footer').checkVisibility());
  if (!footerShown) {
    check(where, 'no phone footer here, so no sheet', size[0] > 900);
    return ctx.close();
  }
  await page.locator('.sheet-footer summary').click();
  await page.waitForTimeout(250);
  const st = await page.evaluate(() => ({
    position: getComputedStyle(document.querySelector('.sheet-footer')).position,
    x: !!document.querySelector('.more-close')?.checkVisibility(),
    map: document.getElementById('map-container').checkVisibility({ visibilityProperty: true }),
  }));
  check(where, 'More opens as the card it was: no sheet, no x, the map still drawn', st.position !== 'fixed' && !st.x && st.map, st);
  await ctx.close();
}

for (const size of SIDEWAYS) await message(size, 'EX1 1HS', 'NOT COVERED YET');
for (const size of [SIDEWAYS[0], SIDEWAYS[2]]) await message(size, 'qwertyplace', 'NOT FOUND');
for (const size of SIDEWAYS) await more(size);
for (const size of [[390, 844], [390, 420], [1366, 768]]) await unchanged(size);

await browser.close();
server.close();

const expected = SIDEWAYS.length * 5 + 2 * 5 + SIDEWAYS.length * 6 + 3;
if (checks < expected) {
  console.error(`\nFAIL: ran ${checks} checks, expected at least ${expected}.`);
  process.exit(1);
}
if (failures.length) {
  console.error(`\nFAIL: ${failures.length} problem(s):`);
  for (const f of failures) console.error('  - ' + f);
  process.exit(1);
}
console.log(`\nA message stands beside the map, and More is a sheet with every link in reach (${checks} checks).`);
