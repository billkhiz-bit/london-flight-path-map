/**
 * The full map's controls stay out of the map's way (Bill's pick B, 2026-12-31; claude.ai/artifact/ERs1Ae64k1yrY5NBtcqfF2).
 *
 * They had covered 29% of a computer's map: a row of countries, a row of ten cities, a small map of England and three lines
 * of links. Held here, on a computer:
 *   - one bar with the name and the city, clear of the zoom buttons whatever the city is called; the countries, the chips and
 *     the three lines are gone, and the controls together cover no more than the share below;
 *   - the city menu lists every city in CITY_DATA once, under its country, each one a mouse reaches, with the small map in
 *     it; a choice, Escape and a press anywhere else close it, the focus never lost;
 *   - the links are one line, "Contains OS data" on it, the other links under More, every one reachable, closed the same way;
 *   - the picker follows the layout: made narrow with the menu open, the chips are back and hold the focus;
 * on an upright phone, that the city on screen fills the screen's width, inside the part of it that is the map's;
 * and that no flight dot is drawn until it flies (with motion off all of them stood in the map's top left corner).
 *
 * Serves the working tree. RED-PROOF: SKY_INDEX=<another copy of index.html> node tests/clear-map.mjs
 */
/* global CITY_DATA, cityOf, currentCity, projection, overlayBand, hideMapCards, fitHeight, fittedScale, setMobileView */
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { toCity } from './to-city.mjs';

const ROOT = process.cwd();
const PORT = Number(process.env.SKY_PORT) || 8987;
const MAP = resolve(process.env.SKY_INDEX || 'index.html');
const MOST_COVERED = 16; // per cent of a 1366x850 window's map; 14 when built, 29 before
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
};
const server = createServer(async (req, res) => {
  let p;
  try {
    p = decodeURIComponent(req.url.split('?')[0]);
  } catch {
    return res.writeHead(400).end();
  }
  const file = p === '/' || p === '/index.html' ? MAP : resolve(ROOT, '.' + p);
  const rel = relative(ROOT, file);
  if (file !== MAP && (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel))) return res.writeHead(403).end();
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

let checks = 0;
let failed = 0;
const lines = {};
const ok = (at, cond, name, detail = '') => {
  checks += 1;
  if (!cond) failed += 1;
  (lines[at] ||= []).push(`  ${cond ? 'ok  ' : 'FAIL'} ${name}${cond || detail === '' ? '' : '  ' + JSON.stringify(detail)}`);
};

const browser = await chromium.launch();
async function open({ width, height, phone = false, motion = false, query = '' }) {
  const context = await browser.newContext({
    viewport: { width, height }, isMobile: phone, hasTouch: phone, serviceWorkers: 'block', reducedMotion: motion ? 'no-preference' : 'reduce',
  });
  await context.addInitScript(() => {
    localStorage.setItem('skipgc', 't');
    localStorage.setItem('flightmap_hint_seen', '1');
  });
  // Nothing from outside: what is held here is the page's own.
  await context.route('**/*', (route) => (route.request().url().startsWith(`http://127.0.0.1:${PORT}/`) ? route.continue() : route.abort()));
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${PORT}/index.html${query}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelectorAll('.layer-labels, path.borough').length > 30, null, { timeout: 30000 });
  await page.waitForTimeout(600);
  return page;
}
/** Of `selector`'s elements, the words of those whose middle is not theirs to press. */
const unreachable = (page, selector) =>
  page.evaluate((sel) => {
    return [...document.querySelectorAll(sel)]
      .filter((e) => {
        const b = e.getBoundingClientRect();
        const hit = b.width && document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
        return !(hit && (hit === e || e.contains(hit)));
      })
      .map((e) => e.textContent.trim());
  }, selector);
const menuState = (page) =>
  page.evaluate(() => ({
    open: !document.getElementById('city-menu').hidden,
    said: document.getElementById('city-pick').getAttribute('aria-expanded'),
    focus: document.activeElement.id || document.activeElement.className || document.activeElement.tagName,
  }));

async function desktop(width, height) {
  const at = `${width}x${height}`;
  const page = await open({ width, height });
  const bar = await page.evaluate(() => {
    const shown = (q) => (document.querySelector(q)?.getBoundingClientRect().width || 0) > 0;
    const name = document.getElementById('city-pick-name');
    const title = document.querySelector('.map-title');
    const zoomLeft = document.querySelector('.map-controls').getBoundingClientRect().left;
    const was = name.textContent;
    const fits = Object.values(CITY_DATA).map((c) => {
      name.textContent = c.label;
      const b = title.getBoundingClientRect();
      return { label: c.label, clear: b.right + 8 <= zoomLeft, tall: Math.round(b.height) };
    });
    name.textContent = was;
    return {
      picker: shown('.map-title #city-pick'), was, label: cityOf(currentCity).label,
      gone: ['.country-selector', '.city-selector', '#locator'].filter(shown),
      bad: fits.filter((f) => !f.clear || f.tall > 48),
    };
  });
  ok(at, bar.picker && bar.was === bar.label, 'one bar holds the name and the city', bar);
  ok(at, !bar.gone.length, 'no countries, chips or small map on the map', bar.gone);
  ok(at, !bar.bad.length, "every city's name fits the bar on one line, clear of the zoom buttons", bar.bad);

  // The city menu.
  await page.click('#city-pick');
  const menu = await page.evaluate(() => {
    const items = [...document.querySelectorAll('.city-menu-item')];
    const box = document.getElementById('city-menu').getBoundingClientRect();
    const map = document.getElementById('map-container').getBoundingClientRect();
    return {
      ids: items.map((b) => b.dataset.pickCity).sort().join(),
      want: Object.keys(CITY_DATA).sort().join(),
      country: items.every((b) => b.closest('[role="group"]').querySelector('.city-menu-head').textContent === CITY_DATA[b.dataset.pickCity].country),
      pressed: items.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.pickCity).join(),
      inside: box.left >= map.left && box.right <= map.right && box.top >= map.top && box.bottom <= map.bottom,
      box: [box.left, box.top, box.right, box.bottom].map(Math.round),
      small: Math.min(...items.map((b) => b.getBoundingClientRect().height)),
      picture: document.getElementById('locator-svg').getBoundingClientRect().width,
    };
  });
  const opened = await menuState(page);
  ok(at, opened.open && opened.said === 'true' && /city-menu-item/.test(opened.focus), 'the picker opens the menu on the city shown', opened);
  ok(at, menu.ids === menu.want && menu.country && menu.pressed === 'london', 'every city once, under its country, the current one marked', menu);
  ok(at, menu.inside && menu.small >= 24, 'the menu lies inside the map', menu);
  ok(at, menu.picture > 60, 'the small map of the cities is in it', menu.picture);
  const hidden = await unreachable(page, '.city-menu-item');
  ok(at, !hidden.length, 'a mouse reaches every city in it', hidden);
  await page.keyboard.press('Escape');
  const shut = await menuState(page);
  ok(at, !shut.open && shut.said === 'false' && shut.focus === 'city-pick', 'Escape closes it, the focus back on the picker', shut);
  await page.click('#city-pick');
  await page.mouse.click(Math.round(width * 0.3), height - 130);
  ok(at, !(await menuState(page)).open, 'a press on the map closes it');

  // The links.
  const line = await page.evaluate(() => {
    const nav = document.querySelector('.site-footer');
    const legend = document.querySelector('.map-legend').getBoundingClientRect();
    const layers = document.querySelector('.layer-toggles').getBoundingClientRect();
    const b = nav.getBoundingClientRect();
    const credit = [...nav.querySelectorAll('span')].find((s) => s.textContent.includes('Contains OS data')).getBoundingClientRect();
    return {
      tall: Math.round(b.height), shown: [...nav.querySelectorAll('a')].filter((a) => a.getClientRects().length).map((a) => a.textContent.trim()),
      credit: credit.width > 0 && credit.bottom <= innerHeight, clear: b.top >= legend.bottom && b.right <= layers.left,
    };
  });
  ok(at, line.shown.join() === 'Privacy,Terms' && line.tall <= (width > 1200 ? 32 : 66), 'the links are one line: Privacy, Terms and More', line);
  ok(at, line.credit, '"Contains OS data" is on it', line);
  ok(at, line.clear, 'it is clear of the legend and the layer buttons', line);
  // With a card on the map where they open: a press outside our councils leaves one, and it lay over the first row.
  await page.evaluate(() => {
    const card = document.getElementById('outside-card');
    card.hidden = false;
    card.style.cssText = `left: 24px; top: ${document.querySelector('.site-footer').offsetTop - 250}px`;
  });
  await page.click('.foot-more > summary');
  const lost = await unreachable(page, '.foot-links a');
  const count = await page.evaluate(() => document.querySelectorAll('.foot-links a').length);
  ok(at, count >= 19 && !lost.length, 'More opens the rest, every one reachable', { count, lost });
  await page.keyboard.press('Escape');
  const less = await page.evaluate(() => ({ open: document.querySelector('.foot-more').open, focus: document.activeElement.tagName }));
  await page.evaluate(() => hideMapCards());
  ok(at, !less.open && less.focus === 'SUMMARY', 'Escape closes More, the focus back on it', less);
  await page.click('.foot-more > summary');
  await page.focus('#search-input');
  ok(at, !(await page.evaluate(() => document.querySelector('.foot-more').open)), 'leaving it closes More');

  if (width === 1366) {
    const share = await page.evaluate(() => {
      const host = document.getElementById('map-container');
      const box = host.getBoundingClientRect();
      const over = [...host.children].filter((e) => e.id !== 'map-svg').map((e) => e.getBoundingClientRect()).filter((r) => r.width > 1);
      let all = 0;
      let under = 0;
      for (let y = box.top + 3; y < box.bottom; y += 6) {
        for (let x = box.left + 3; x < box.right; x += 6) {
          all += 1;
          if (over.some((r) => x > r.left && x < r.right && y > r.top && y < r.bottom)) under += 1;
        }
      }
      return (under / all) * 100;
    });
    ok(at, share > 3 && share <= MOST_COVERED, `the controls cover no more than ${MOST_COVERED}% of the map`, share);

    // A choice, then the layout changing under an open menu.
    await page.click('#city-pick');
    await page.click('.city-menu-item[data-pick-city="merseyside"]');
    await page.waitForFunction(() => currentCity === 'merseyside' && document.querySelectorAll('path.borough').length === 5, null, { timeout: 20000 });
    const chose = { ...(await menuState(page)), name: await page.textContent('#city-pick-name') };
    ok(at, !chose.open && chose.focus === 'city-pick' && chose.name === 'Merseyside', 'a choice switches the city and closes the menu', chose);
    await page.click('#city-pick');
    await page.setViewportSize({ width: 800, height: 1000 });
    await page.waitForTimeout(500);
    const narrow = await page.evaluate(() => ({
      home: document.getElementById('city-pick').parentElement.className, open: !document.getElementById('city-menu').hidden,
      focus: document.activeElement.dataset.city || document.activeElement.tagName,
      chips: document.querySelector('.city-selector').getBoundingClientRect().width > 0,
    }));
    ok(at, /search-box/.test(narrow.home) && !narrow.open && narrow.chips && narrow.focus === 'merseyside', 'made narrow, the chips are back and hold the focus', narrow);
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(500);
    const wide = await page.evaluate(() => ({ home: document.getElementById('city-pick').parentElement.className, focus: document.activeElement.id }));
    ok(at, /map-title/.test(wide.home) && wide.focus === 'city-pick', 'made wide again, the picker is back in the bar and has the focus', wide);
  }
  await page.context().close();
}

/** The outlines' own box against the part of an upright phone's screen that is the map's. */
async function phone(width, height) {
  const at = `${width}x${height}, a phone`;
  const page = await open({ width, height, phone: true });
  const ids = await page.evaluate(() => Object.keys(CITY_DATA));
  const seen = [];
  for (const id of ids) {
    if (id !== 'london') await toCity(page, id);
    seen.push(
      await page.evaluate((id) => {
        const host = document.getElementById('map-container');
        const w = host.clientWidth;
        const [top, bottom] = overlayBand(host, host.clientHeight);
        const boxes = [...document.querySelectorAll('path.borough')].map((p) => p.getBBox());
        const x0 = Math.min(...boxes.map((b) => b.x));
        const x1 = Math.max(...boxes.map((b) => b.x + b.width));
        const y0 = Math.min(...boxes.map((b) => b.y));
        const y1 = Math.max(...boxes.map((b) => b.y + b.height));
        return {
          id, across: (x1 - x0) / w, down: (y1 - y0) / (bottom - top),
          off: Math.max(Math.abs((x0 + x1) / 2 - w / 2), Math.abs((y0 + y1) / 2 - (top + bottom) / 2)),
          out: Math.max(-x0, x1 - w, top - y0, y1 - bottom),
        };
      }, id)
    );
  }
  const full = (s) => Math.max(s.across / 0.9, s.down / 0.95);
  const [london] = seen;
  ok(at, full(london) > 0.98 && london.off < 2, 'London fills the width and stands in the middle of the map in sight', london);
  // The others too, but for a step down or aside where a council's name would lie under a button (tests/map-fit.mjs).
  const small = seen.filter((s) => full(s) < 0.79);
  const whole = seen.filter((s) => full(s) > 0.95);
  ok(at, seen.length >= 12 && !small.length && whole.length >= 8, `all ${seen.length} cities nearly fill it, ${whole.length} of them whole`, small);
  ok(at, seen.every((s) => s.out < 1), 'and none runs past it', seen.filter((s) => s.out >= 1));
  await page.context().close();
}

/** The councils whose middle is under something laid over the map: what a finger would press there is not the map. */
const covered = (page) =>
  page.evaluate(() => {
    const svg = document.getElementById('map-svg');
    return [...document.querySelectorAll('path.borough')].filter((p) => {
      const b = p.getBoundingClientRect();
      const el = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
      return el && !svg.contains(el);
    }).length;
  });

/** The fit reads the buttons as they stand at rest: with the legend open it threw the map 190 px, and left it there. */
async function legendOpen(width, height) {
  const at = `${width}x${height}, the legend open`;
  const page = await open({ width, height, phone: true });
  const middle = () => page.evaluate(() => { const b = document.querySelector('.layer-boroughs').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2, b.width]; });
  const was = await middle();
  await page.tap('#legend-toggle');
  const open1 = await page.getAttribute('#legend-toggle', 'aria-expanded');
  await page.evaluate(() => setMobileView('ranking'));
  await page.waitForTimeout(500);
  await page.evaluate(() => setMobileView('search'));
  await page.waitForTimeout(700);
  const now = await middle();
  ok(at, open1 === 'true' && was.every((v, i) => Math.abs(v - now[i]) < 3), 'Rankings and back leaves the city where it was', { open1, was, now });
  const hidden = {};
  for (const id of ['nyc', 'southyorkshire', 'merseyside', 'teesside', 'westmidlands', 'bayarea']) {
    if ((await page.getAttribute('#legend-toggle', 'aria-expanded')) !== 'true') await page.tap('#legend-toggle');
    await toCity(page, id);
    await page.waitForTimeout(400);
    await page.tap('#legend-toggle');
    await page.waitForTimeout(200);
    const n = await covered(page);
    if (n) hidden[id] = n;
  }
  ok(at, !Object.keys(hidden).length, 'a city chosen with it open has no council under a button once it closes', hidden);
  await page.context().close();
}

/** Where the bigger fit is not for: a sheet over part of the map, and a width whose layers and legend are always open. */
async function notFilled() {
  const sheet = await open({ width: 320, height: 568, phone: true, query: '?tabbed=0' });
  const half = await open({ width: 507, height: 768, phone: true });
  for (const [at, page] of [['320x568, ?tabbed=0', sheet], ['507x768, half a tablet', half]]) {
    const bigger = [];
    for (const id of ['manchester', 'bayarea', 'nyc']) {
      await toCity(page, id);
      await page.waitForTimeout(400);
      const s = await page.evaluate(() => {
        const host = document.getElementById('map-container');
        return { is: projection.scale(), as: fittedScale(cityOf(currentCity).scale, host.clientWidth, fitHeight(host, host.clientHeight)) };
      });
      if (Math.abs(s.is / s.as - 1) > 0.001) bigger.push({ id, ...s });
    }
    ok(at, !bigger.length, 'the city keeps the size it had', bigger);
    await page.context().close();
  }
}

/** A window made another size, or a tablet turned: the focus goes to a control still on screen, and no open list is left behind. */
async function turned() {
  const at = 'the layout changing';
  for (const [from, to, held] of [
    [[820, 1180], [1180, 820], '.city-btn.active'],
    [[844, 390], [1366, 850], '.city-btn.active'],
    [[390, 844], [1366, 850], '#city-pick'],
    [[1366, 850], [390, 844], '#city-pick'],
  ]) {
    const page = await open({ width: from[0], height: from[1] });
    await page.focus(held);
    await page.setViewportSize({ width: to[0], height: to[1] });
    await page.waitForTimeout(500);
    const focus = await page.evaluate(() => document.activeElement.id || document.activeElement.tagName);
    ok(at, focus === 'city-pick', `${from.join('x')} to ${to.join('x')}: the focus goes to the picker`, focus);
    await page.context().close();
  }
  const page = await open({ width: 1180, height: 820 });
  await page.click('.foot-more > summary');
  await page.evaluate(() => document.activeElement.blur()); // Safari gives a pressed control no focus, so none leaves it
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.waitForTimeout(500);
  ok(at, !(await page.evaluate(() => document.querySelector('.foot-more').open)), 'an open More closes when its line is no longer drawn');
  await page.context().close();
}

async function dots(motion) {
  const at = motion ? 'motion on' : 'motion off';
  const page = await open({ width: 1366, height: 850, motion });
  const read = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('.layer-paths circle')].map((c) => ({ shown: getComputedStyle(c).display !== 'none', x: c.cx.animVal.value, y: c.cy.animVal.value }))
    );
  const first = await read();
  await page.waitForTimeout(500);
  const then = await read();
  const shown = then.filter((c) => c.shown);
  ok(at, then.length > 20 && !shown.some((c) => !c.x && !c.y), 'no dot stands in the corner', { all: then.length, shown: shown.length });
  if (motion) ok(at, shown.length === then.length && then.some((c, i) => Math.abs(c.x - first[i].x) > 0.5), 'the dots fly', shown.length);
  else ok(at, !shown.length, 'no dot is drawn', shown.length);
  await page.context().close();
}

const JOBS = [
  () => desktop(1366, 850), () => desktop(901, 700), () => desktop(1920, 1000), () => desktop(1024, 600),
  () => phone(390, 844), () => phone(320, 568), () => dots(false), () => dots(true),
  () => legendOpen(390, 844), () => legendOpen(320, 568), () => notFilled(), () => turned(),
];
// Four at a time: they share nothing but the server.
for (let i = 0; i < JOBS.length; i += 4) {
  const done = await Promise.allSettled(JOBS.slice(i, i + 4).map((job) => job()));
  done.forEach((d, n) => d.status === 'rejected' && ok(`part ${i + n + 1}`, false, 'it ran to its end', String(d.reason?.stack || d.reason).slice(0, 600)));
}
await browser.close();
server.close();
for (const [at, said] of Object.entries(lines)) console.log(`\n${at}\n${said.join('\n')}`);
console.log(`\n${failed ? 'FAIL' : 'PASS'}: ${checks - failed} of ${checks} checks`);
process.exit(failed || checks < 85 ? 1 : 0);
