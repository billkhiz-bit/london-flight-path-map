// No button's words take the iPhone's own blue, and SAVE keeps clear of its box.
//
// WHY THIS EXISTS. A <button> does not inherit the page's colour: with no `color` of its own it takes the browser's. That
// is black on Windows, in Chromium and in Playwright's WebKit alike, and iOS's bright blue on a real iPhone and in our
// app, where the map's profile buttons, zoom buttons and location button all came out blue (3.37:1 on their white, under
// WCAG's 4.5:1). No check on this PC could see it: Apple's simulator did (2026-12-25). The same pictures showed SAVE
// touching its box's right edge.
//
// HOW. iOS's default is copied into a cascade LAYER, which loses to any rule of the page's own, just as a browser's
// default does. Whatever is DRAWN in that blue has no colour of its own. The map is taken through its phone and desktop
// states, because most of its buttons are drawn only after something is pressed.
//
// Serves the WORKING TREE; the shared stub answers our API and every other off-site request is aborted. RED-PROOF: SKY_INDEX serves another copy of the map.
//
//   node tests/ios-button-colours.mjs

import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stubLiveApi } from './stub-live-api.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8967;
const BASE = `http://127.0.0.1:${PORT}`;
const TYPES = {
  '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript', '.json': 'application/json',
  '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
};
const server = createServer(async (req, res) => {
  const end = (code) => { res.writeHead(code); res.end(); };
  if (req.headers.host !== `127.0.0.1:${PORT}`) return end(421);
  try {
    let url = decodeURIComponent(req.url.split('?')[0]);
    if (url.endsWith('/')) url += 'index.html';
    const file = url === '/index.html' && process.env.SKY_INDEX ? process.env.SKY_INDEX : normalize(join(ROOT, url));
    if (file !== process.env.SKY_INDEX && !file.startsWith(normalize(ROOT) + sep)) return end(403);
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch { end(404); }
});
await new Promise((ok) => server.listen(PORT, '127.0.0.1', ok));

let fails = 0;
let passed = 0;
const check = (at, what, ok, detail = '') => {
  if (ok) passed += 1;
  else { fails += 1; console.log(`  FAIL ${at}: ${what}  ${JSON.stringify(detail)}`); }
};

const BLUE = 'rgb(0, 136, 255)';
const IOS = `@layer ios { button, input:is([type=button], [type=submit], [type=reset]) { color: ${BLUE} } }`;
const browser = await chromium.launch();

/** One saved place, so the Saved tab draws its own buttons and not an empty list's words. */
const SAVED = { postcode: 'TW9 3PZ', borough: 'Richmond', noiseLevel: 'moderate', buyerScore: '6.1', city: 'london' };
const TOKEN = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';

async function open(path, width, height) {
  const context = await browser.newContext({ viewport: { width, height }, bypassCSP: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await context.route((u) => u.host !== `127.0.0.1:${PORT}`, (r) => r.abort());
  const page = await context.newPage();
  // Answers the example and the status page's probes here, so both draw their results and no demo key is spent; anything
  // it passes on falls through to the block above.
  page.stubHits = await stubLiveApi(page);
  await page.addInitScript((t) => localStorage.setItem('flightmap_device_token', t), TOKEN);
  await page.route((u) => /\/favourites$/.test(u.pathname), (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ favourites: [SAVED] }) }));
  await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
  await page.addStyleTag({ content: IOS });
  return page;
}
/** What is drawn in iOS's blue, by name, and how many buttons are drawn at all: none drawn would prove nothing. */
const read = (page) => page.evaluate((blue) => {
  const drawn = [...document.querySelectorAll('button, input[type=button], input[type=submit], input[type=reset]')]
    .filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
  const name = (e) => `${e.id ? '#' + e.id : '.' + [...e.classList].join('.')} "${e.textContent.trim().slice(0, 20)}"`;
  return { drawn: drawn.length, blue: [...new Set(drawn.filter((e) => getComputedStyle(e).color === blue).map(name))] };
}, BLUE);

// ---- the full map, state by state ----
async function map(width, height) {
  const at = `/map/ ${width}x${height}`;
  const phone = width <= 900 || height <= 500;
  const page = await open('/index.html', width, height);
  await page.waitForFunction(() => document.querySelectorAll('#map-container svg path').length > 30);
  const state = async (what) => {
    const r = await read(page);
    check(at, `${what}: buttons are drawn`, r.drawn > 0, r);
    check(at, `${what}: none in the iPhone's blue`, r.blue.length === 0, r.blue);
  };
  await state('before a search');
  // The desktop keeps its layers in view and has no button for them; a phone must have one.
  const layers = page.locator('#layers-trigger');
  check(at, 'a phone has its Layers button', !phone || (await layers.isVisible()));
  if (await layers.isVisible()) {
    await layers.click();
    await state('Layers open');
    await page.keyboard.press('Escape');
  }
  if (await page.locator('#city-pick').isVisible()) {
    await page.locator('#city-pick').click();
    await state('the city menu');
    await page.keyboard.press('Escape');
  }
  // By its link: a typed place is looked up at postcodes.io, and this test asks nobody anything.
  await page.goto(`${BASE}/index.html?city=london&borough=Hounslow`, { waitUntil: 'domcontentloaded' });
  await page.addStyleTag({ content: IOS });
  await page.locator('.answer-card .fav-btn').waitFor({ state: 'visible' });
  await state('a borough\'s answer');
  // SAVE inside its box: the word's own ink against the border, not the button's outer size.
  for (const word of ['SAVE', 'SAVED']) {
    const gap = await page.evaluate((w) => {
      const b = document.querySelector('.answer-card .fav-btn');
      const text = [...b.childNodes].reverse().find((n) => n.nodeType === 3 && n.data.trim());
      if (!text) return null;
      text.data = w;
      const range = document.createRange();
      range.selectNodeContents(text);
      const [r, box] = [range.getBoundingClientRect(), b.getBoundingClientRect()];
      const icon = b.querySelector('svg').getBoundingClientRect();
      const card = document.querySelector('.answer-card').getBoundingClientRect();
      return { right: box.right - r.right, left: icon.left - box.left, inCard: box.right <= card.right && box.left >= card.left };
    }, word);
    check(at, `${word} stands 8 px clear of its box`, !!gap && gap.right >= 8 && gap.left >= 8 && gap.inCard, gap);
  }
  if (phone) {
    for (const tab of ['ranking', 'saved']) {
      // Never skipped: the Saved tab was looked for under another name, found missing and passed over (audit M-20, 2026-12-26).
      const button = page.locator(`.mobile-nav-btn[data-mview="${tab}"]`);
      const there = await button.isVisible();
      check(at, `a phone has its ${tab} tab`, there);
      if (!there) continue;
      await button.click();
      if (tab === 'saved') await page.locator('#favourites-list .fav-item').waitFor({ state: 'visible' });
      await state(`the ${tab} tab`);
    }
  }
  await page.context().close();
}

// ---- every other page's buttons, its phone menu open where it has one ----
const PAGES = [
  '/home/', '/about/', '/api/', '/how-it-works/', '/open-data/', '/bay-area/', '/area/', '/pricing.html', '/privacy.html',
  '/terms.html', '/changes.html', '/home/reports/', '/home/reports/street/', '/score-demo/', '/score-demo/status.html',
];
async function other(path) {
  const page = await open(path, 390, 844);
  const menu = page.locator('.menu-btn:visible').first();
  if (await menu.count()) await menu.click();
  const r = await read(page);
  check(path, "none in the iPhone's blue", r.blue.length === 0, r.blue);
  if (path.endsWith('status.html')) check(path, 'its probes were answered here, not by the live API', page.stubHits.count > 0, page.stubHits);
  await page.context().close();
}

await Promise.all([map(390, 844), map(320, 568), map(844, 390), map(1366, 900)]);
for (let i = 0; i < PAGES.length; i += 5) await Promise.all(PAGES.slice(i, i + 5).map(other));
await browser.close();
server.close();
console.log(fails ? `ios button colours: ${fails} FAILED, ${passed} passed` : `ios button colours: ${passed} passed`);
process.exit(fails ? 1 : 0);
