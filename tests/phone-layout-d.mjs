// An upright phone, layout D (Bill's pick, 2026-12-14; the board "B and C combined" on claude.ai/artifact/Eos8LbeTHjusgDdAzmxWW9).
//
// WHY THIS EXISTS. On an upright phone the full map had three bars before its answer: the country tabs and the city chips
// (8 px words on 24 px targets, half of them off the screen), then the search card, then the panel's heading band; the
// answer floated over a map nobody could see, and its findings were two half-width tiles whose open one left a gap beside
// it. D is one top bar (the city as a menu, then the search), the map in a strip under it with the answer's pin in it, the
// answer card straight under the strip with its close inside, and the findings as full-width rows that open in place.
//
// WHAT IT ASSERTS, at three upright sizes, through the page and never through its CSS:
//   - one top bar: the picker names the city and sits in the search's row; the chips and the country tabs are gone;
//   - the menu lists every city in CITY_DATA once, under its country, 44 px a row, the current one pressed and focused;
//     Escape closes it to the picker; a choice switches the city, and the chips (still the holder) agree;
//   - with an answer: the strip runs from the bar's foot to the card's top, the pin at its middle (a flight aimed before
//     the redraw that moves the projection landed it under the bar, still "inside" the strip by 18 px), the
//     card's first line, its close and its Save each reachable by a finger, the panel's heading kept for a screen reader;
//   - every findings group is one column of rows at least 44 px tall, each the group's full width;
//   - reading down the answer folds the strip and keeps the close; back at the top the strip returns;
//   - the strip opens the whole map: the answer set aside, "Back to the answer" focused, the map live under a finger;
//     Escape brings the answer back unchanged, the focus on the strip; the close then gives the map back and the strip goes;
// and where D must NOT apply: a phone on its side, a tablet, a desktop (none of its controls shown, the chips kept).
//
// postcodes.io is stubbed with its real shape and every other off-site request aborted: no network.
//
//   node tests/phone-layout-d.mjs

import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8987;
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
// The third value: a FIRST visit, with the search guide's Try chips under the bar. Otherwise a returning visitor (the
// guide seen): there the answer shortens the bar less, so a flight aimed on the old projection lands INSIDE the strip,
// 54 px off its middle, where the second look (which brings back a pin outside the strip) cannot see it. On a first
// visit the miss is larger and that second look catches it; both must end at the middle.
const UPRIGHT = [
  [320, 568, false],
  [390, 844, false],
  [440, 956, false],
  [390, 844, true],
];
// The third value: does that layout draw the panel's heading with an answer open? On its side it does not (the column
// holds the answer from the top, 2026-12-10), and that is master's, untouched by D.
const NOT_D = [
  [568, 320, false],
  [844, 390, false],
  [600, 960, true],
  [1366, 900, true],
];

const failures = [];
let checks = 0;
function check(where, what, ok, saw) {
  checks++;
  if (!ok) failures.push(`${where}: ${what}${saw === undefined ? '' : ` (${typeof saw === 'string' ? saw : JSON.stringify(saw)})`}`);
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${where.padEnd(9)} ${what}`);
}

const browser = await chromium.launch();

async function open(width, height, first = true) {
  const touch = width < 1000;
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  if (!first) await page.addInitScript(() => localStorage.setItem('flightmap_hint_seen', '1'));
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) =>
    /api\.postcodes\.io\/postcodes\/SW11(%20)?1AA$/i.test(route.request().url())
      ? route.fulfill({ contentType: 'application/json', body: JSON.stringify({ status: 200, result: SW11 }) })
      : route.abort()
  );
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelectorAll('path.borough').length > 4, null, { timeout: 30000 });
  return { ctx, page };
}
async function search(page, pc) {
  await page.fill('#search-input', pc);
  await page.press('#search-input', 'Enter');
  await page.waitForFunction(() => document.querySelector('#sidebar-content .answer-card .ac-head')?.textContent.trim(), null, { timeout: 20000 });
  // A redraw is asked for 160 ms after a result and a flight takes 450: what is measured is the map at rest.
  await page.waitForTimeout(1500);
  await page.evaluate(() => document.activeElement?.blur());
}

/** A box, or null when the element is missing or not drawn. */
const box = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1 ? { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height } : null;
  }, sel);
/** Would a finger at the element's centre reach it? */
const reach = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return 'missing';
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return 'not drawn';
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return 'off screen';
    const hit = document.elementFromPoint(x, y);
    return hit === el || el.contains(hit) ? 'yes' : `covered by ${hit?.tagName.toLowerCase()}${hit?.id ? '#' + hit.id : ''}.${[...(hit?.classList || [])].join('.')}`;
  }, sel);

for (const [w, h, first] of UPRIGHT) {
  const at = `${w}x${h}${first ? '*' : ''}`;
  console.log(`\n${at}, upright${first ? ', a first visit' : ''}`);
  const { ctx, page } = await open(w, h, first);
  try {

  // ONE TOP BAR.
  const label = await page.evaluate(() => CITY_DATA[currentCity].label);
  const pick = await box(page, '#city-pick');
  const input = await box(page, '#search-input');
  check(at, 'the city picker is drawn and a finger reaches it', (await reach(page, '#city-pick')) === 'yes', await reach(page, '#city-pick'));
  check(at, 'it names the city on screen', (await page.evaluate(() => document.getElementById('city-pick-name')?.textContent)) === label, label);
  check(at, 'it sits in the search box\'s row, to its left', !!pick && !!input && Math.abs(pick.top + pick.height / 2 - (input.top + input.height / 2)) < 6 && pick.right <= input.left, { pick, input });
  check(at, 'the bar starts at the top of the screen, edge to edge', !!(await box(page, '.search-box')) && (await box(page, '.search-box')).top <= 1 && (await box(page, '.search-box')).width >= w - 1, await box(page, '.search-box'));
  check(at, 'no city chips and no country tabs', !(await box(page, '.city-selector')) && !(await box(page, '.country-selector')), { chips: await box(page, '.city-selector'), tabs: await box(page, '.country-selector') });

  // THE MENU.
  await page.click('#city-pick');
  const menu = await page.evaluate(() => {
    const m = document.getElementById('city-menu');
    const items = [...m.querySelectorAll('.city-menu-item')];
    const nav = document.getElementById('mobile-nav')?.getBoundingClientRect();
    return {
      shown: !m.hidden && m.getBoundingClientRect().height > 0,
      expanded: document.getElementById('city-pick').getAttribute('aria-expanded'),
      ids: items.map((b) => b.dataset.pickCity),
      want: Object.keys(CITY_DATA),
      short: items.filter((b) => b.getBoundingClientRect().height < 44).map((b) => b.dataset.pickCity),
      underCountry: items.every((b) => b.closest('[role="group"]')?.querySelector('.city-menu-head')?.textContent === CITY_DATA[b.dataset.pickCity].country),
      pressed: items.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.pickCity),
      current: currentCity,
      focused: document.activeElement?.dataset?.pickCity || document.activeElement?.id,
      clearOfNav: !nav || m.getBoundingClientRect().bottom <= nav.top + 1,
    };
  });
  check(at, 'the picker opens its menu', menu.shown && menu.expanded === 'true', menu);
  check(at, 'the menu lists every city in CITY_DATA, once', menu.ids.length === menu.want.length && menu.want.every((id) => menu.ids.includes(id)), menu.ids);
  check(at, 'each under its own country', menu.underCountry);
  check(at, 'every row 44 px or more', menu.short.length === 0, menu.short);
  check(at, 'the city on screen pressed, and focused', menu.pressed.length === 1 && menu.pressed[0] === menu.current && menu.focused === menu.current, menu);
  check(at, 'the menu stops above the tab bar', menu.clearOfNav);
  await page.keyboard.press('Escape');
  const shut = await page.evaluate(() => ({ hidden: document.getElementById('city-menu').hidden, expanded: document.getElementById('city-pick').getAttribute('aria-expanded'), focus: document.activeElement?.id }));
  check(at, 'Escape closes it, the focus back on the picker', shut.hidden && shut.expanded === 'false' && shut.focus === 'city-pick', shut);
  await page.click('#city-pick');
  await page.click('.city-menu-item[data-pick-city="merseyside"]');
  await page.waitForFunction(() => currentCity === 'merseyside' && document.querySelectorAll('path.borough').length > 2, null, { timeout: 20000 }).catch(() => {});
  const chose = await page.evaluate(() => ({ city: currentCity, name: document.getElementById('city-pick-name').textContent, chip: document.querySelector('.city-btn.active')?.dataset.city, hidden: document.getElementById('city-menu').hidden }));
  check(at, 'a choice switches the city; the picker and the chips agree', chose.city === 'merseyside' && chose.name === 'Merseyside' && chose.chip === 'merseyside' && chose.hidden, chose);
  await page.click('#city-pick');
  await page.click('.city-menu-item[data-pick-city="london"]');
  await page.waitForFunction(() => currentCity === 'london' && document.querySelectorAll('path.borough').length > 30, null, { timeout: 20000 });

  // AN ANSWER.
  await search(page, 'SW11 1AA');
  const bar = await box(page, '.search-box');
  const strip = await box(page, '#map-strip');
  const card = await box(page, '#tab-analysis');
  const pin = await page.evaluate(() => {
    const p = document.querySelector('.postcode-pin');
    if (!p) return null;
    const t = d3.zoomTransform(document.querySelector('#map-svg'));
    const [x, y] = projection([panelSubject.analysis.lon, panelSubject.analysis.lat]);
    const top = document.getElementById('map-container').getBoundingClientRect().top;
    return { x: t.applyX(x), y: t.applyY(y) + top };
  });
  check(at, 'the strip runs from the bar\'s foot to the card\'s top', !!bar && !!strip && !!card && Math.abs(strip.top - bar.bottom) <= 1 && Math.abs(strip.bottom - card.top) <= 1 && strip.height >= 100, { bar, strip, card });
  check(at, 'the postcode\'s pin is at the strip\'s middle', !!pin && !!strip && Math.abs(pin.y - (strip.top + strip.bottom) / 2) <= strip.height * 0.2 && Math.abs(pin.x - w / 2) <= w * 0.2, { pin, strip });
  for (const [sel, what] of [
    ['.answer-card .ac-where', "the card's first line"],
    ['#result-close', 'the close'],
    ['.answer-card .fav-btn', 'Save'],
    ['#map-strip', "the strip's button"],
  ])
    check(at, `${what}: a finger reaches it`, (await reach(page, sel)) === 'yes', await reach(page, sel));
  const close = await box(page, '#result-close');
  const ac = await box(page, '.answer-card');
  check(at, 'the close stands inside the card, at its top right', !!close && !!ac && close.top >= ac.top && close.right <= ac.right + 1 && close.top - ac.top < 30, { close, ac });
  const heading = await page.evaluate(() => ({ text: document.getElementById('sidebar-title').textContent.trim(), h: document.querySelector('.sidebar-header').getBoundingClientRect().height }));
  check(at, "the panel's heading is kept for a screen reader, not drawn", heading.text.length > 0 && heading.h <= 1, heading);
  check(at, 'no hint under the bar while an answer is open', !(await box(page, '#search-hint')));
  const rows = await page.evaluate(() =>
    [...document.querySelectorAll('#tab-analysis .tiles')].map((g) => {
      const gw = g.getBoundingClientRect().width;
      const cols = getComputedStyle(g).gridTemplateColumns.split(' ').length;
      const sums = [...g.querySelectorAll('details.tile > summary')].map((s) => s.getBoundingClientRect());
      return { cols, n: sums.length, short: sums.filter((r) => r.height < 44).length, narrow: sums.filter((r) => r.width < gw - 8).length };
    })
  );
  check(at, 'findings drawn', rows.length >= 3 && rows.every((g) => g.n > 0), rows);
  check(at, 'every findings group is one column', rows.every((g) => g.cols === 1), rows);
  check(at, 'each row is 44 px or more and the full width', rows.every((g) => g.short === 0 && g.narrow === 0), rows);
  // A row opens across the full width, and nothing sits beside it.
  await page.click('#tab-analysis details.tile > summary');
  const opened = await page.evaluate(() => {
    const t = document.querySelector('#tab-analysis details.tile[open]');
    const g = t?.closest('.tiles');
    return t ? { w: t.getBoundingClientRect().width, gw: g.getBoundingClientRect().width } : null;
  });
  check(at, 'an open row is the full width', !!opened && opened.w >= opened.gw - 6, opened);
  await page.click('#tab-analysis details.tile[open] > summary');

  // READ DOWN, THEN BACK UP.
  await page.evaluate(() => { document.getElementById('tab-analysis').scrollTop = 0; });
  await page.waitForTimeout(300);
  const stripH = (await box(page, '#map-strip'))?.height;
  await page.evaluate(() => { document.getElementById('tab-analysis').scrollTop = 300; });
  await page.waitForTimeout(500);
  const folded = { strip: await box(page, '#map-strip'), card: await box(page, '#tab-analysis'), bar: await box(page, '.search-box') };
  check(at, 'reading down the answer folds the strip: the card rises to the bar', !folded.strip && !!folded.card && Math.abs(folded.card.top - folded.bar.bottom) <= 1, folded);
  check(at, 'the close is still reachable, read down', (await reach(page, '#result-close')) === 'yes', await reach(page, '#result-close'));
  await page.evaluate(() => { document.getElementById('tab-analysis').scrollTop = 0; });
  await page.waitForTimeout(500);
  check(at, 'back at the top the strip returns', Math.abs(((await box(page, '#map-strip'))?.height || 0) - stripH) <= 1, await box(page, '#map-strip'));

  // THE WHOLE MAP, AND BACK.
  const where = await page.textContent('.answer-card .ac-where');
  await page.click('#map-strip');
  await page.waitForTimeout(700);
  const mapOpen = await page.evaluate(() => {
    // Any council outline a finger reaches, anywhere between the bar and the tab bar: under the answer there was none.
    const top = document.querySelector('.search-box').getBoundingClientRect().bottom;
    const bottom = document.getElementById('mobile-nav')?.getBoundingClientRect().top || innerHeight;
    let spot = null;
    for (let i = 1; i < 12 && !spot; i++)
      for (let j = 1; j < 12 && !spot; j++) {
        const x = (innerWidth * i) / 12;
        const y = top + ((bottom - top) * j) / 12;
        if (document.elementFromPoint(x, y)?.closest?.('path.borough')) spot = [x, y];
      }
    return {
      answerShown: !!document.getElementById('tab-analysis').getBoundingClientRect().height,
      focus: document.activeElement?.id,
      live: !!spot,
      inert: document.querySelector('#map-svg').inert,
    };
  });
  check(at, 'the strip opens the whole map: the answer set aside', !mapOpen.answerShown, mapOpen);
  check(at, '"Back to the answer" is focused and a finger reaches it', mapOpen.focus === 'answer-back' && (await reach(page, '#answer-back')) === 'yes', { ...mapOpen, reach: await reach(page, '#answer-back') });
  check(at, 'the whole map is live under a finger', mapOpen.live && !mapOpen.inert, mapOpen);
  check(at, 'Layers can be reached on the whole map', (await reach(page, '#layers-trigger')) === 'yes', await reach(page, '#layers-trigger'));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  const backAgain = await page.evaluate(() => ({ card: !!document.querySelector('#sidebar-content .answer-card'), where: document.querySelector('.answer-card .ac-where')?.textContent, shown: document.getElementById('tab-analysis').getBoundingClientRect().height > 0, focus: document.activeElement?.id }));
  check(at, 'Escape brings the same answer back, the focus on the strip', backAgain.card && backAgain.shown && backAgain.where === where && backAgain.focus === 'map-strip', backAgain);

  // THE CLOSE.
  await page.click('#result-close', { timeout: 5000 });
  await page.waitForTimeout(500);
  check(at, 'the close takes the answer and the strip away', !(await page.$('#sidebar-content .answer-card')) && !(await box(page, '#map-strip')));
  check(at, 'the picker stays', (await reach(page, '#city-pick')) === 'yes', await reach(page, '#city-pick'));

  // RANKINGS keeps the bar (every tab has kept the search since the May redesign), and the picker there changes the
  // ranking's city: on that tab the chips were behind the hidden map, so nothing could.
  await page.click('.mobile-nav-btn[data-mview="ranking"]');
  await page.waitForTimeout(600);
  const rk = await page.evaluate(() => ({ view: document.querySelector('.app').dataset.mview, heading: document.querySelector('.sidebar-header').getBoundingClientRect().height }));
  const rkPick = await reach(page, '#city-pick');
  check(at, 'Rankings keeps the top bar: the picker and the search', rk.view === 'ranking' && rkPick === 'yes' && !!(await box(page, '#search-input')), { ...rk, pick: rkPick });
  check(at, 'Rankings draws no panel heading above its own', rk.heading <= 1, rk);
  await page.click('#city-pick');
  await page.click('.city-menu-item[data-pick-city="bristol"]');
  await page.waitForFunction(() => currentCity === 'bristol', null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(800);
  const rk2 = await page.evaluate(() => ({ city: currentCity, view: document.querySelector('.app').dataset.mview, ranked: document.getElementById('borough-ranking')?.textContent || '' }));
  check(at, "a city chosen on Rankings ranks that city's areas, and stays on Rankings", rk2.city === 'bristol' && rk2.view === 'ranking' && /South Gloucestershire|North Somerset/.test(rk2.ranked), { city: rk2.city, view: rk2.view, ranked: rk2.ranked.slice(0, 80) });
  check(at, 'no page errors', page.errors.length === 0, page.errors);
  } catch (e) {
    check(at, 'every step could be taken', false, e.message.split('\n')[0]);
  }
  await ctx.close();
}

for (const [w, h, heading] of NOT_D) {
  const at = `${w}x${h}`;
  console.log(`\n${at}, not D`);
  const { ctx, page } = await open(w, h);
  try {
  check(at, 'no picker, no strip, no way back: D is upright phones only', !(await box(page, '#city-pick')) && !(await box(page, '#map-strip')) && !(await box(page, '#answer-back')));
  check(at, 'the city chips are kept', !!(await box(page, '.city-selector')));
  await search(page, 'SW11 1AA');
  check(at, 'with an answer: still no strip and no way back', !(await box(page, '#map-strip')) && !(await box(page, '#answer-back')) && !(await box(page, '#city-pick')));
  check(at, heading ? "the panel's heading still drawn" : "the panel's heading hidden, as on its side before", ((await box(page, '.sidebar-header'))?.height || 0) > 1 === heading, await box(page, '.sidebar-header'));
  check(at, 'no page errors', page.errors.length === 0, page.errors);
  } catch (e) {
    check(at, 'every step could be taken', false, e.message.split('\n')[0]);
  }
  await ctx.close();
}

await browser.close();
server.close();
console.log(`\n${checks - failures.length} of ${checks} checks passed`);
if (failures.length) {
  console.log('\nFAILURES:');
  failures.forEach((f) => console.log('  ' + f));
  process.exit(1);
}
