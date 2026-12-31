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

/* global d3, projection, panelSubject, currentCity, CITY_DATA, PERSONAS, currentPersona, switchCity, switchTab, setPersona,
   selectBoroughByName, openNeighbourhood, renderBoroughRanking, rankingView:writable -- the page's own, read inside page.evaluate */
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, dirname, resolve, relative, isAbsolute, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toCity } from './to-city.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// RED-PROOF: SKY_INDEX serves another copy of the map (e.g. master's, from `git show master:index.html`).
const MAP = process.env.SKY_INDEX;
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
// Only files under ROOT, and only to a request that names this server (audit M-5, 2026-12-17): `/..%2F` decoded to a
// path outside the repo, and any Host was answered, so a page elsewhere could read the files by DNS rebinding.
const server = createServer(async (req, res) => {
  const end = (code) => {
    res.writeHead(code);
    res.end();
  };
  if (req.headers.host !== `127.0.0.1:${server.address().port}`) return end(421);
  let p;
  try {
    p = decodeURIComponent(req.url.split('?')[0]);
  } catch {
    return end(400);
  }
  if (!extname(p)) p = p.replace(/\/$/, '') + '/index.html';
  let file;
  if (MAP && p === '/index.html') file = resolve(MAP);
  else {
    file = resolve(ROOT, '.' + p);
    const rel = relative(ROOT, file);
    if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) return end(403);
  }
  try {
    const buf = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream' });
    res.end(buf);
  } catch {
    end(404);
  }
});
// A free port, so this can run beside another test; Chromium refuses a few ports outright (net::ERR_UNSAFE_PORT), and
// this PC's Windows hands out ephemeral ports from 1024 (the loop of scripts/render_bay_area_share.mjs).
const UNSAFE_PORTS = new Set([1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080]);
for (;;) {
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  if (!UNSAFE_PORTS.has(server.address().port)) break;
  await new Promise((ok) => server.close(ok));
}
const BASE = `http://127.0.0.1:${server.address().port}/`;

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

/** Measures used inside the page, installed as a script in every page this test opens. */
function installMeasures() {
  const lum = (colour) => {
    const v = colour.match(/[\d.]+/g).slice(0, 3).map((n) => {
      const c = n / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  };
  window.__measure = {
    lum,
    // WCAG's contrast ratio of two computed colours.
    ratio: (a, b) => {
      const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
      return (x + 0.05) / (y + 0.05);
    },
    // The painted extent of an element's text: its box can be narrower than the text that overflows it.
    textRect: (el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return r.getBoundingClientRect();
    },
    // The focus ring as drawn, against the nearest solid colour behind it.
    ring: (el) => {
      const s = getComputedStyle(el);
      let on = el.parentElement;
      while (on && /^(transparent|rgba\(.*, 0(\.\d+)?\))$/.test(getComputedStyle(on).backgroundColor)) on = on.parentElement;
      const behind = on ? getComputedStyle(on).backgroundColor : 'rgb(255, 255, 255)';
      return { style: s.outlineStyle, behind, ratio: s.outlineStyle === 'none' ? 0 : window.__measure.ratio(s.outlineColor, behind) };
    },
  };
}

async function open(width, height, first = true, { before, ...options } = {}) {
  const touch = width < 1000;
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch, serviceWorkers: 'block', ...options });
  const page = await ctx.newPage();
  if (before) await before(page);
  await page.addInitScript(installMeasures);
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
/** Where the postcode's own point is drawn on screen, from the projection and the zoom (null with no pin). */
const pinAt = (page) =>
  page.evaluate(() => {
    if (!document.querySelector('.postcode-pin')) return null;
    const t = d3.zoomTransform(document.querySelector('#map-svg'));
    const [x, y] = projection([panelSubject.analysis.lon, panelSubject.analysis.lat]);
    const top = document.getElementById('map-container').getBoundingClientRect().top;
    return { x: t.applyX(x), y: t.applyY(y) + top };
  });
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

  // ONE KEY, ONE EFFECT (audit M-2, 2026-12-17): with Layers open on the whole map, Escape closes Layers alone. The whole
  // map's listener, in the capture phase, ran first and closed both.
  await page.click('#map-strip');
  await page.waitForTimeout(700);
  await page.click('#layers-trigger');
  await page.waitForTimeout(300);
  const layersOpen = await page.getAttribute('#layers-trigger', 'aria-expanded');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const oneKey = await page.evaluate(() => ({ mapOpen: document.querySelector('.app').classList.contains('map-open'), layers: document.getElementById('layers-trigger').getAttribute('aria-expanded') }));
  check(at, 'with Layers open on the whole map, one Escape closes Layers and the map stays whole', layersOpen === 'true' && oneKey.layers === 'false' && oneKey.mapOpen, { layersOpen, ...oneKey });
  // Back to the answer, whichever way that went, so each step below has its own verdict.
  if (oneKey.layers === 'true') await page.click('#layers-trigger');
  if (oneKey.mapOpen) await page.click('#answer-back');
  await page.waitForTimeout(500);

  // CLOSED FROM THE KEYBOARD, READ DOWN (audit I-2 and M-6, 2026-12-17): the focus goes to the search box, not <body>;
  // and the next answer opens at its top with its strip, the pin in it. The hidden card had kept its offset, so the next
  // answer opened folded and part-way down, the pin under the card.
  await page.evaluate(() => { document.getElementById('tab-analysis').scrollTop = 300; });
  await page.waitForTimeout(500);
  const wasFolded = await page.evaluate(() => document.querySelector('.app').classList.contains('strip-folded'));
  await page.focus('#result-close');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  const keyClose = await page.evaluate(() => ({ answer: !!document.querySelector('#sidebar-content .answer-card'), focus: document.activeElement?.id || document.activeElement?.tagName }));
  check(at, 'read down, Enter on the close takes the answer and gives the focus to the search box', wasFolded && !keyClose.answer && keyClose.focus === 'search-input', { wasFolded, ...keyClose });
  await search(page, 'SW11 1AA');
  const strip2 = await box(page, '#map-strip');
  const pin2 = await pinAt(page);
  const top2 = await page.evaluate(() => ({ scrollTop: document.getElementById('tab-analysis').scrollTop, folded: document.querySelector('.app').classList.contains('strip-folded') }));
  check(at, 'the next answer opens at its top, its strip open', top2.scrollTop === 0 && !top2.folded && Math.abs((strip2?.height || 0) - stripH) <= 1, { ...top2, strip2, stripH });
  check(at, "and its pin at the strip's middle", !!pin2 && !!strip2 && Math.abs(pin2.y - (strip2.top + strip2.bottom) / 2) <= strip2.height * 0.2, { pin2, strip2 });
  await page.focus('#tab-analysis details.tile > summary');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  const escClose = await page.evaluate(() => ({ answer: !!document.querySelector('#sidebar-content .answer-card'), focus: document.activeElement?.id || document.activeElement?.tagName }));
  check(at, 'Escape from a findings row closes the answer, the focus to the search box', !escClose.answer && escClose.focus === 'search-input', escClose);
  await search(page, 'SW11 1AA');

  // THE CLOSE, BY A TAP: it moves no focus to the search box, which could bring a phone's keyboard up over the map.
  await page.click('#result-close', { timeout: 5000 });
  await page.waitForTimeout(500);
  check(at, 'the close takes the answer and the strip away', !(await page.$('#sidebar-content .answer-card')) && !(await box(page, '#map-strip')));
  check(at, 'a tap on the close puts no focus in the search box', (await page.evaluate(() => document.activeElement?.id)) !== 'search-input');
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

// EDGES (audit 2026-12-17), each reached on purpose at one size.
const textSpacing = '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }';
{
  // M-1: the council figures landing while the whole map is open redraw the answer under it. The map stays whole and the
  // focus stays on "Back to the answer"; both went (mapOpen false, focus <body>).
  const at = '390 late';
  console.log('\n390x844, the council figures landing late (M-1)');
  let release;
  const held = new Promise((r) => (release = r));
  const { ctx, page } = await open(390, 844, false, {
    before: (p) => p.route(/\/data\/borough-extra\.json/, async (route) => { await held; await route.continue(); }),
  });
  try {
    await search(page, 'SW11 1AA');
    await page.focus('#map-strip');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(700);
    await page.evaluate(() => {
      window.__redraws = 0;
      new MutationObserver(() => window.__redraws++).observe(document.getElementById('sidebar-content'), { childList: true });
    });
    const landed = page.waitForResponse(/\/data\/borough-extra\.json/);
    release();
    await landed;
    await page.waitForTimeout(2000);
    const late = await page.evaluate(() => ({ redraws: window.__redraws, mapOpen: document.querySelector('.app').classList.contains('map-open'), focus: document.activeElement?.id || document.activeElement?.tagName }));
    check(at, 'the answer was drawn again under the whole map (the case is reached)', late.redraws > 0, late);
    check(at, 'and the map stays whole, the focus on "Back to the answer"', late.mapOpen && late.focus === 'answer-back', late);
    // The rings are read on the whole map, opened from the keyboard again wherever the late data closed it.
    if (!late.mapOpen || late.focus !== 'answer-back') {
      if (!late.mapOpen) {
        await page.focus('#map-strip');
        await page.keyboard.press('Enter');
      } else {
        await page.focus('#answer-back');
        await page.keyboard.press('Shift');
      }
      await page.waitForTimeout(700);
    }

    // M-7: the way back's ring lies inside the dark pill and stands 3:1 from it; the strip's ring has white on both sides.
    const ring = await page.evaluate(() => {
      const { ratio } = window.__measure;
      const s = getComputedStyle(document.getElementById('answer-back'));
      return { visible: document.getElementById('answer-back').matches(':focus-visible'), inside: parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth) <= 0, ratio: ratio(s.outlineColor, s.backgroundColor), border: parseFloat(s.borderTopWidth) };
    });
    check(at, '"Back to the answer": its ring inside the dark pill, 3:1 from it', ring.visible && ring.inside && ring.ratio >= 3, ring);
    check(at, 'and an edge a contrast theme can draw', ring.border >= 1, ring);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    const halo = await page.evaluate(() => {
      const { lum, ratio } = window.__measure;
      const el = document.getElementById('map-strip');
      const s = getComputedStyle(el);
      const inset = /inset/.test(s.boxShadow) ? s.boxShadow : '';
      const px = inset.match(/(-?[\d.]+)px/g)?.map(parseFloat) || [];
      const spread = px.length >= 4 ? px[3] : 0;
      const colour = inset.match(/rgba?\([^)]*\)/)?.[0] || 'rgb(0, 0, 0)';
      return { focused: document.activeElement === el && el.matches(':focus-visible'), spread, ring: -parseFloat(s.outlineOffset), white: lum(colour) > 0.99, ratio: ratio(s.outlineColor, colour) };
    });
    check(at, "the strip's ring sits on white both sides, 3:1 from it", halo.focused && halo.white && halo.spread > halo.ring && halo.ratio >= 3, halo);

    // M-12: the city menu open, the phone turned. It closes, the focus on a control on screen, and stays closed upright.
    if (await box(page, '#result-close')) await page.click('#result-close');
    await page.waitForTimeout(400);
    await page.focus('#city-pick');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    const menuOpen = await page.evaluate(() => !document.getElementById('city-menu').hidden && document.getElementById('city-menu').contains(document.activeElement));
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(600);
    const turned = await page.evaluate(() => {
      const a = document.activeElement;
      return { hidden: document.getElementById('city-menu').hidden, expanded: document.getElementById('city-pick').getAttribute('aria-expanded'), focus: a?.id || a?.className || a?.tagName, drawn: !!a && a !== document.body && a.getClientRects().length > 0 };
    });
    check(at, 'the city menu open, the phone turned: it closes, the focus on a control on screen', menuOpen && turned.hidden && turned.expanded === 'false' && turned.drawn, { menuOpen, ...turned });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(600);
    check(at, 'upright again, the menu stays closed', await page.evaluate(() => document.getElementById('city-menu').hidden));
    check(at, 'no page errors', page.errors.length === 0, page.errors);
  } catch (e) {
    check(at, 'every step could be taken', false, e.message.split('\n')[0]);
  }
  await ctx.close();
}
{
  // M-11: with reduced motion the map JUMPS to the answer. It flew 1 to 2 over ~0.7 s (34 distinct transforms).
  const at = '390 still';
  console.log('\n390x844, reduced motion (M-11)');
  const { ctx, page } = await open(390, 844, false, { reducedMotion: 'reduce' });
  try {
    await page.evaluate(() => {
      window.__zooms = [];
      const node = document.querySelector('#map-svg');
      const tick = () => {
        window.__zooms.push(String(d3.zoomTransform(node)));
        if (window.__zooms.length < 600) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await search(page, 'SW11 1AA');
    const zooms = await page.evaluate(() => [...new Set(window.__zooms)]);
    // 2 times where /streets/ has not been built (a fresh clone), closer where it has.
    const last = Number(zooms.at(-1).match(/scale\((.+)\)$/)?.[1]);
    check(at, 'the map moves to the answer in jumps, never a flight', zooms.length >= 2 && zooms.length <= 4 && last >= 2, zooms);
    check(at, 'no page errors', page.errors.length === 0, page.errors);
  } catch (e) {
    check(at, 'every step could be taken', false, e.message.split('\n')[0]);
  }
  await ctx.close();
}
// M-10: every city's name is WHOLE in the picker (Bill's pick, 2026-12-17: two lines, never an ellipsis). At 320 seven of
// the twelve were cut, at 390 two. Measured on the name's TEXT against the picker's box, at most two lines, and the bar
// the same height for every city, so a long name never moves the strip or the answer under it.
for (const [w, h] of [[320, 568], [390, 844]]) {
  const at = `${w} names`;
  console.log(`\n${w}x${h}, every city's name in the picker (M-10)`);
  const { ctx, page } = await open(w, h, false);
  try {
    const ids = await page.evaluate(() => Object.keys(CITY_DATA));
    const seen = [];
    for (const id of ids) {
      await toCity(page, id);
      await page.waitForFunction((c) => document.getElementById('city-pick-name')?.textContent === CITY_DATA[c].label, id);
      await page.waitForTimeout(250);
      seen.push(await page.evaluate(() => {
        const name = document.getElementById('city-pick-name');
        const pick = document.getElementById('city-pick').getBoundingClientRect();
        const r = document.createRange();
        r.selectNodeContents(name);
        const lines = [...r.getClientRects()].filter((q) => q.width > 0);
        const t = r.getBoundingClientRect();
        // The text inside the NAME's own box, where an ellipsis clips it (the picker's padding and chevron gave a cut
        // name 24 px to spill into and still read as inside), and that box inside the picker. Up and down, a text box
        // stands ~1 px past a 1.15 line by the font's own ascent, where a clamped third line would be ~15 px out: 3 px.
        const own = name.getBoundingClientRect();
        const within = (a, b, v = 0.5) => a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.top >= b.top - v && a.bottom <= b.bottom + v;
        return {
          name: name.textContent,
          lines: new Set(lines.map((q) => Math.round(q.top))).size,
          inside: within(t, own, 3) && within(own, pick),
          bar: Math.round(document.querySelector('.search-box').getBoundingClientRect().height * 10) / 10,
        };
      }));
    }
    check(at, 'every city in CITY_DATA was named (the case is reached)', seen.length === ids.length && seen.length >= 12, seen.map((s) => s.name));
    check(at, "every city's name lies whole inside the picker", seen.every((s) => s.inside), seen.filter((s) => !s.inside).map((s) => s.name));
    check(at, 'on at most two lines', seen.every((s) => s.lines >= 1 && s.lines <= 2), seen.filter((s) => s.lines > 2 || s.lines < 1));
    check(at, 'and the bar keeps one height for every city', new Set(seen.map((s) => s.bar)).size === 1, [...new Set(seen.map((s) => s.bar))]);
    // WCAG 1.4.12's text spacing may take a third line; nothing clamps the name, so it hides no word.
    const longest = ids.reduce((a, b) => (seen[ids.indexOf(b)].name.length > seen[ids.indexOf(a)].name.length ? b : a));
    await page.addStyleTag({ content: textSpacing });
    await page.evaluate((c) => switchCity(c), longest);
    await page.waitForFunction((c) => document.getElementById('city-pick-name')?.textContent === CITY_DATA[c].label, longest);
    await page.waitForTimeout(250);
    const spaced = await page.evaluate(() => {
      const name = document.getElementById('city-pick-name');
      const pick = document.getElementById('city-pick').getBoundingClientRect();
      const own = name.getBoundingClientRect();
      const t = window.__measure.textRect(name);
      const within = (a, b, v = 0.5) => a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.top >= b.top - v && a.bottom <= b.bottom + v;
      return { whole: within(t, own, 3) && within(own, pick), text: [t.left, t.right, t.top, t.bottom].map(Math.round), own: [own.left, own.right, own.top, own.bottom].map(Math.round) };
    });
    check(at, `with WCAG text spacing, "${seen[ids.indexOf(longest)].name}" still lies whole inside the picker`, spaced.whole, spaced);
    check(at, 'no page errors', page.errors.length === 0, page.errors);
  } catch (e) {
    check(at, 'every step could be taken', false, e.message.split('\n')[0]);
  }
  await ctx.close();
}
{
  // M-8 and M-9: WCAG 1.4.12's text spacing at 320. No findings row's name runs into its verdict, and no score row's
  // value runs off the card. Measured on the TEXT, which overflowed boxes that stayed in place.
  const at = '320 spaced';
  console.log('\n320x568, WCAG text spacing (M-8, M-9)');
  const { ctx, page } = await open(320, 568, false);
  try {
    await search(page, 'SW11 1AA');
    await page.addStyleTag({ content: textSpacing });
    await page.evaluate(() => document.querySelectorAll('.answer-card details').forEach((d) => (d.open = true)));
    await page.waitForTimeout(400);
    const spaced = await page.evaluate(() => {
      const { textRect } = window.__measure;
      const card = document.querySelector('.answer-card').getBoundingClientRect();
      const rows = [...document.querySelectorAll('#tab-analysis details.tile > summary')];
      const overlaps = rows
        .map((s) => {
          const level = s.querySelector('.t-level');
          if (!level || !level.textContent.trim()) return null;
          const lv = textRect(level);
          const hit = [...s.querySelectorAll('.t-name, .t-sub')].find((el) => {
            const t = textRect(el);
            return t.width && t.right > lv.left + 0.5 && t.bottom > lv.top && t.top < lv.bottom;
          });
          return hit ? hit.textContent.trim() : null;
        })
        .filter(Boolean);
      const values = [...document.querySelectorAll('.answer-card .score-row-value')].filter((v) => v.getClientRects().length);
      const past = values.filter((v) => textRect(v).right > card.right + 0.5).map((v) => `${v.textContent.trim()} to ${Math.round(textRect(v).right)}`);
      return { rows: rows.length, values: values.length, overlaps, past, cardRight: card.right };
    });
    check(at, 'findings and score rows measured (the case is reached)', spaced.rows >= 5 && spaced.values >= 5, spaced);
    check(at, "no findings row's name runs into its verdict", spaced.overlaps.length === 0, spaced.overlaps);
    check(at, "no score row's value runs off the card", spaced.past.length === 0, spaced.past);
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
  // A computer has the picker too since 2026-12-31, in the map's own bar (tests/clear-map.mjs); a tablet and a phone on its
  // side keep the city buttons.
  const computer = w > 900 && h > 500;
  const picker = async () => !!(await box(page, computer ? '.search-box #city-pick' : '#city-pick'));
  check(at, "no picker by the search, no strip, no way back: D is upright phones only", !(await picker()) && !(await box(page, '#map-strip')) && !(await box(page, '#answer-back')));
  check(at, computer ? 'its cities are in the bar over the map' : 'the city chips are kept', !!(await box(page, computer ? '.map-title #city-pick' : '.city-selector')));
  await search(page, 'SW11 1AA');
  check(at, 'with an answer: still no strip and no way back', !(await box(page, '#map-strip')) && !(await box(page, '#answer-back')) && !(await picker()));
  check(at, heading ? "the panel's heading still drawn" : "the panel's heading hidden, as on its side before", ((await box(page, '.sidebar-header'))?.height || 0) > 1 === heading, await box(page, '.sidebar-header'));
  check(at, 'no page errors', page.errors.length === 0, page.errors);
  } catch (e) {
    check(at, 'every step could be taken', false, e.message.split('\n')[0]);
  }
  await ctx.close();
}

// AUDIT 2026-12-26, each reached on purpose. `london`/`bay` open the page at rest on that city.
const bay = async (page) => {
  await page.evaluate(() => switchCity('bayarea'));
  await page.waitForFunction(() => currentCity === 'bayarea' && document.querySelectorAll('path.borough').length > 40, null, { timeout: 20000 });
};
const view = (page) =>
  page.evaluate(() => {
    const app = document.querySelector('.app');
    const f = document.activeElement;
    return { view: app.dataset.mview, mapOpen: app.classList.contains('map-open'), focus: f?.id || (f?.matches('.persona-btn.active') ? 'the profile in use' : f?.tagName) };
  });
{
  // I-4 and M-13: a San Francisco neighbourhood has no answer card. Its name was nowhere on an upright phone, and the map's
  // controls under its card kept the keyboard's focus.
  const at = '390 bay';
  console.log('\n390x844, a San Francisco neighbourhood and Change profile (I-4, I-5, M-13)');
  const { ctx, page } = await open(390, 844, false);
  try {
    await bay(page);
    await page.evaluate(() => openNeighbourhood('Mission'));
    await page.waitForFunction(() => panelSubject.bay?.tier === 'neighbourhood', null, { timeout: 15000 });
    await page.waitForTimeout(900);
    const named = await page.evaluate(() => {
      const el = document.getElementById('place-name');
      if (!el) return { text: 'no name' };
      const r = window.__measure.textRect(el);
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const x = document.getElementById('result-close').getBoundingClientRect();
      const under = [el, document.querySelector('#sidebar-content .property-note')].some((n) => {
        const range = document.createRange();
        range.selectNodeContents(n);
        return [...range.getClientRects()].some((b) => b.right > x.left && b.left < x.right && b.bottom > x.top && b.top < x.bottom);
      });
      const words = window.__measure.textRect(document.querySelector('#sidebar-content .property-note'));
      return { text: el.textContent, height: r.height, seen: r.height > 12 && el.contains(hit), under, left: r.left, wordsLeft: words.left };
    });
    check(at, 'the card says which neighbourhood it is, in sight', named.text === 'Mission' && named.seen, named);
    check(at, 'and its words stand clear of the close', named.under === false, named);
    check(at, 'and it starts where the words under it start', Math.abs(named.left - named.wordsLeft) <= 2, named);
    const covered = await page.evaluate(() => ['layers-trigger', 'locate-me'].map((id) => [id, !!document.getElementById(id)?.closest('[inert]')]));
    check(at, "the map's controls under the card are out of the keyboard's way", covered.every(([, inert]) => inert), covered);

    // I-5: the tab was switched and the view was not, so the table was drawn over the live map.
    await page.evaluate(() => selectBoroughByName('Palo Alto'));
    await page.waitForFunction(() => document.querySelector('#sidebar-content .bay-change-profile'), null, { timeout: 10000 });
    check(at, 'a scored city is named by its answer card alone', (await page.locator('#place-name').count()) === 0);
    await page.waitForTimeout(700);
    await page.focus('#sidebar-content .bay-change-profile');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    const changed = await view(page);
    check(at, 'Change profile opens the Rankings view, the focus on the profile in use', changed.view === 'ranking' && changed.focus === 'the profile in use', changed);
    const ring = await page.evaluate(() => window.__measure.ring(document.activeElement));
    check(at, 'and shows it: a ring 3:1 from what is behind it', ring.style === 'solid' && ring.ratio >= 3, ring);
    check(at, 'no page errors', page.errors.length === 0, page.errors);
  } catch (e) {
    check(at, 'every step could be taken', false, e.message.split('\n')[0]);
  }
  await ctx.close();
}
{
  const at = '768 bay';
  console.log('\n768x1024, Change profile on a tablet (I-5)');
  const { ctx, page } = await open(768, 1024, false);
  try {
    await bay(page);
    await page.evaluate(() => selectBoroughByName('Palo Alto'));
    await page.waitForFunction(() => document.querySelector('#sidebar-content .bay-change-profile'), null, { timeout: 10000 });
    await page.locator('#sidebar-content .bay-change-profile').click();
    await page.waitForTimeout(400);
    const changed = await view(page);
    check(at, 'Change profile opens the Rankings view', changed.view === 'ranking' && changed.focus === 'the profile in use', changed);
  } catch (e) {
    check(at, 'every step could be taken', false, e.message.split('\n')[0]);
  }
  await ctx.close();
}
{
  // I-6: with the whole map open, the council already on screen, chosen again. By name alone it was "the same answer", so the
  // map stayed over it while "Results loaded" was announced. A profile change is a redraw and must not close the map (M-1).
  const at = '390 again';
  console.log('\n390x844, the same council chosen again, and a search on its way (I-6, M-16)');
  const { ctx, page } = await open(390, 844, false);
  try {
    await page.evaluate(() => selectBoroughByName('Hounslow'));
    await page.waitForTimeout(1200);
    await page.locator('#map-strip').click();
    await page.waitForTimeout(700);
    const whole = await view(page);
    const kept = await page.evaluate(() => {
      setPersona(Object.keys(PERSONAS).find((k) => k !== currentPersona));
      return new Promise((r) => setTimeout(() => r(document.querySelector('.app').classList.contains('map-open')), 300));
    });
    check(at, 'the whole map is open, and a profile change leaves it so', whole.mapOpen && kept, { whole, kept });
    await page.evaluate(() => selectBoroughByName('Hounslow'));
    await page.waitForTimeout(700);
    const again = await view(page);
    check(at, 'choosing the same council again brings its answer back', !again.mapOpen && (await reach(page, '#sidebar-content .ac-head')) === 'yes', { ...again, reach: await reach(page, '#sidebar-content .ac-head') });

    // M-16: a search on its way is said in the heading an upright phone hides, so nothing said it. The strip must not move:
    // the pin is aimed into it while the words are up.
    let release;
    const held = new Promise((r) => (release = r));
    await page.route(/api\.postcodes\.io/, async (route) => { await held; await route.fallback(); });
    const before = await box(page, '#map-strip');
    await page.fill('#search-input', 'SW11 1AA');
    await page.press('#search-input', 'Enter');
    await page.waitForTimeout(400);
    const during = await page.evaluate(() => {
      const head = document.querySelector('.sidebar-header');
      const title = document.getElementById('sidebar-title');
      head.style.pointerEvents = 'auto'; // it lets a finger through to the strip; asked here only what is drawn on top
      const r = window.__measure.textRect(title);
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      head.style.pointerEvents = '';
      return { text: title.textContent, seen: r.height > 10 && head.contains(top), card: !!document.querySelector('#sidebar-content .answer-card') };
    });
    const strip = await box(page, '#map-strip');
    check(at, 'with an answer open, a new search is seen to be on its way', during.card && during.text === 'SEARCHING...' && during.seen, during);
    check(at, 'and the strip has not moved', !!strip && strip.top === before.top && strip.height === before.height, { before, strip });
    release();
    await page.waitForFunction(() => panelSubject.kind === 'postcode', null, { timeout: 15000 });
    await page.waitForTimeout(1500);
    const pin = await pinAt(page);
    const after = await box(page, '#map-strip');
    check(at, "the answer lands, the words gone, its pin at the strip's middle", !(await box(page, '.sidebar-header')) && !!pin && Math.abs(pin.y - (after.top + after.bottom) / 2) <= after.height * 0.2, { pin, after });
    check(at, 'no page errors', page.errors.length === 0, page.errors);
  } catch (e) {
    check(at, 'every step could be taken', false, e.message.split('\n')[0]);
  }
  await ctx.close();
}
// M-16 with no strip under the words: the card risen over it, or the whole map open. Laid over the card, they hid Save, the
// close and "Back to the answer", and let a tap through to each (code review, 2026-12-26).
for (const state of ['folded', 'whole map']) {
  const at = `390 ${state}`;
  console.log(`\n390x844, a search on its way, the strip ${state === 'folded' ? 'folded' : 'opened to the whole map'} (M-16)`);
  const { ctx, page } = await open(390, 844, false);
  try {
    await page.evaluate(() => selectBoroughByName('Hounslow'));
    await page.waitForTimeout(1200);
    if (state === 'folded') await page.evaluate(() => { document.getElementById('tab-analysis').scrollTop = 200; });
    else await page.locator('#map-strip').click();
    await page.waitForTimeout(600);
    const is = await page.evaluate(() => document.querySelector('.app').className);
    let release;
    const held = new Promise((r) => (release = r));
    await page.route(/api\.postcodes\.io/, async (route) => { await held; await route.fallback(); });
    await page.fill('#search-input', 'SW11 1AA');
    await page.press('#search-input', 'Enter');
    await page.waitForTimeout(500);
    const said = await page.evaluate(() => {
      const band = document.querySelector('.sidebar-header').getBoundingClientRect();
      const card = document.getElementById('tab-analysis').getBoundingClientRect();
      const controls = [...document.querySelectorAll('#answer-back, #tab-analysis button')].filter((b) => b.checkVisibility({ visibilityProperty: true }));
      const under = controls.filter((b) => {
        const r = b.getBoundingClientRect();
        // What is scrolled out of the card is under nothing: only the part inside its window counts.
        const top = b.id === 'answer-back' ? r.top : Math.max(r.top, card.top);
        return top < band.bottom - 0.5 && r.bottom > band.top + 0.5 && top < r.bottom;
      });
      return { height: band.height, text: document.getElementById('sidebar-title').textContent, under: under.map((b) => b.id || b.textContent.trim().slice(0, 20)), controls: controls.length };
    });
    check(at, 'the words are seen and cover no control', new RegExp(state === 'folded' ? 'strip-folded' : 'map-open').test(is) && said.text === 'SEARCHING...' && said.height === 40 && said.controls > 0 && said.under.length === 0, { is, ...said });
    release();
    await page.waitForFunction(() => panelSubject.kind === 'postcode', null, { timeout: 15000 });
    await page.waitForTimeout(1500);
    const pin = await pinAt(page);
    const strip = await box(page, '#map-strip');
    check(at, "the answer lands under an open strip, its pin at the strip's middle", !(await box(page, '.sidebar-header')) && !!pin && !!strip && Math.abs(pin.y - (strip.top + strip.bottom) / 2) <= strip.height * 0.2, { pin, strip });
    check(at, 'no page errors', page.errors.length === 0, page.errors);
  } catch (e) {
    check(at, 'every step could be taken', false, e.message.split('\n')[0]);
  }
  await ctx.close();
}
// M-14: Enter on a Rankings row or a saved place hid the row with its panel, and the focus fell to <body>.
for (const [w, h] of [[390, 844], [1366, 900]]) {
  const at = `${w} rows`;
  console.log(`\n${w}x${h}, a row chosen from the keyboard (M-14)`);
  const { ctx, page } = await open(w, h, false, {
    before: (p) => p.addInitScript(() => localStorage.setItem('flightmap_device_token', '550e8400-e29b-41d4-a716-446655440000')),
  });
  try {
    const show = (name) => page.evaluate((v) => (document.documentElement.classList.contains('is-tabbed') ? window.setMobileView(v === 'favourites' ? 'saved' : v) : switchTab(v)), name);
    await page.evaluate(() => { rankingView = 'borough'; renderBoroughRanking(); });
    await show('ranking');
    await page.focus('#borough-ranking tr[data-rank-name="Camden"]');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
    const ranked = await page.evaluate(() => {
      const f = document.activeElement;
      const r = f.getBoundingClientRect();
      return { focus: f.id || f.tagName, card: document.querySelector('.ac-where')?.textContent, seen: r.top >= 0 && r.bottom <= innerHeight && f.contains(document.elementFromPoint(r.left + 8, r.top + 8)) };
    });
    check(at, "Enter on a Rankings row puts the focus on that council's headline, in sight", ranked.focus === 'ac-head' && /Camden/.test(ranked.card) && ranked.seen, ranked);
    await page.route((u) => /\/favourites$/.test(u.pathname), (route) =>
      route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ favourites: [{ postcode: 'SW11 1AA', city: 'london', borough: 'Wandsworth', noiseLevel: 'Low', buyerScore: 5 }] }) })
    );
    await show('favourites');
    await page.waitForFunction(() => document.querySelector('#favourites-list .fav-open'), null, { timeout: 10000 });
    await page.focus('#favourites-list .fav-open');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => panelSubject.kind === 'postcode', null, { timeout: 15000 });
    await page.waitForTimeout(500);
    const saved = await page.evaluate(() => document.activeElement.id || document.activeElement.tagName);
    check(at, 'Enter on a saved place puts the focus on its headline', saved === 'ac-head', saved);
    const ring = await page.evaluate(() => window.__measure.ring(document.activeElement));
    check(at, 'and shows it: a ring 3:1 from the card', ring.style === 'solid' && ring.ratio >= 3, ring);
    check(at, 'no page errors', page.errors.length === 0, page.errors);
  } catch (e) {
    check(at, 'every step could be taken', false, e.message.split('\n')[0]);
  }
  await ctx.close();
}
// M-15: the pin pulsed for as long as its answer was open, whatever the motion setting (WCAG 2.2.2, 2.3.3).
for (const reducedMotion of ['reduce', 'no-preference']) {
  const at = reducedMotion === 'reduce' ? '390 still' : '390 pulse';
  console.log(`\n390x844, the pin's ring, motion ${reducedMotion} (M-15)`);
  const { ctx, page } = await open(390, 844, false, { reducedMotion });
  try {
    const radius = () => page.evaluate(() => Number(document.querySelector('.postcode-pin circle')?.getAttribute('r')));
    await search(page, 'SW11 1AA');
    const early = await radius();
    // Three pulses are 4.5 s; a redraw of the map draws the pin, and its pulses, again.
    if (reducedMotion !== 'reduce') await page.waitForTimeout(6000);
    const seen = [];
    for (let i = 0; i < 5; i++) {
      seen.push(await radius());
      await page.waitForTimeout(120);
    }
    check(at, reducedMotion === 'reduce' ? 'the ring is still from the start' : 'the ring pulses, then rests', seen.every((r) => r === 14) && (reducedMotion === 'reduce' ? early === 14 : early !== 14), { early, seen });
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
