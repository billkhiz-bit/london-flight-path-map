// The front page (home/index.html + js/home-engine.mjs, at / since 2026-10-06;
// tests/preview-home.mjs while it was trialled at /preview/) is a tool,
// not a picture: a borough tap opens the council area's figures, the search
// takes a postcode or a place name, the routes explain themselves, the URL
// carries the state. None of that is seen by any other gate - a11y, responsive
// and fonts scan the LANDING state - so this one drives each interaction and
// reads the DOM it produced, offline:
//
//   - the open data CSV is the holder of every borough's score, so a card's
//     score is compared against the CSV row (parity with the data, not with
//     the flag the click sets);
//   - postcodes.io and /v1/environment are STUBBED with three real response
//     shapes captured on 2026-10-03 - measured (TW9), estimated (NW1 7PJ,
//     `aircraftQuietEstimated`, the branch the mockup never rendered) and
//     outside every city (EX1 1HS) - and every other offsite request is
//     aborted, so the gate cannot go red on someone else's latency.
//
// It is served HERE the way the SITE serves it: every URL is resolved through
// the Makefile's own upload lines (`make.py --dry-run`), so / is the front page,
// /map/ the full map, /reports/ the reports pages - and a file no target uploads
// is noticed rather than quietly served off the working tree.
//
// Run: node tests/front-page.mjs   (in preflight, blocking)
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { stubLiveApi } from './stub-live-api.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8941;
const TYPES = {
  '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript', '.json': 'application/json',
  '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.csv': 'text/csv', '.pdf': 'application/pdf',
};
// THE LIVE ROUTING, read from the Makefile (2026-10-06). The repo and the site
// disagree at the root since the front page took / and the map moved to /map/,
// so serving the working tree path for path would test a layout nobody visits.
// Each upload line becomes a rule from an S3 key to the file it came from.
const makefile = await readFile(join(ROOT, 'Makefile'), 'utf8');
const deployTargets = [...makefile.matchAll(/^([a-z0-9-]+-deploy):/gm)].map((m) => m[1]);
const dryRun = execFileSync('python', ['scripts/make.py', '--dry-run', ...deployTargets], { cwd: ROOT, encoding: 'utf8' });
const rules = [];
for (const line of dryRun.split(/\r?\n/)) {
  const m = /aws s3 (cp|sync)\s+(\S+)\s+s3:\/\/[^/\s]+\/(\S*)/.exec(line);
  if (!m) continue;
  const [, verb, src, dest] = m;
  // aws's --include patterns match the path under the source folder, and * crosses a slash.
  const includes = [...line.matchAll(/--include\s+"([^"]+)"/g)].map((x) => new RegExp(`^${x[1].replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`));
  if (verb === 'sync' || /--recursive/.test(line)) rules.push({ prefix: dest, src, includes });
  else rules.push({ key: dest.endsWith('/') ? dest + src.split('/').pop() : dest, src });
}
// CloudFront's rewrite: a folder or an extensionless path is served from its index.html.
const keyOf = (p) => (p.endsWith('/') ? `${p}index.html` : extname(p) ? p : `${p}/index.html`).replace(/^\//, '');
const sourceOf = (key) => {
  for (const r of rules) {
    if (r.key !== undefined && r.key === key) return r.src;
    if (r.prefix !== undefined && key.startsWith(r.prefix)) {
      const rest = key.slice(r.prefix.length);
      if (!r.includes.length || r.includes.some((g) => g.test(rest))) return join(r.src, rest);
    }
  }
  return null;
};
// Paths the pages asked for that NO upload line serves. Served off the working tree
// anyway, so the page still renders and the check at the end names each one.
const unrouted = new Set();
const server = createServer(async (req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]);
  let src = sourceOf(keyOf(p));
  if (!src) {
    unrouted.add(p);
    src = keyOf(p);
  }
  try {
    const buf = await readFile(join(ROOT, src));
    res.writeHead(200, { 'Content-Type': TYPES[extname(src)] || 'application/octet-stream' });
    res.end(buf);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${PORT}/`;

// The CSV the page reads, parsed here independently (no quoted fields in it today; assert that).
const csvText = await readFile(join(ROOT, 'open-data', 'sky-score-boroughs.csv'), 'utf8');
if (csvText.includes('"')) throw new Error('the CSV has quoted fields; this parser (and the assumption) needs revisiting');
const [head, ...body] = csvText.trim().split(/\r?\n/).map((l) => l.split(','));
const CSV = body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
const csvRow = (name) => CSV.find((r) => r.borough === name);
// How many routes on the map cross each area (scripts/build_area_route_crossings.mjs): "avoid aircraft
// noise" needs the lowest band AND none crossing (audit 2026-10-16 I-3).
const CROSS = JSON.parse(await readFile(join(ROOT, 'data', 'area-route-crossings.json'), 'utf8')).cities;
const normName = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/[.,'']/g, '').replace(/\s+/g, ' ').trim();
const crossesOf = (r) => {
  const m = CROSS[r.city];
  if (!m) return null;
  const k = Object.keys(m).find((n) => normName(n) === normName(r.borough));
  return k === undefined ? null : m[k];
};
const quietAndClear = (r) => r.quiet !== '' && Number(r.quiet) >= 10 && crossesOf(r) === 0;

// Real postcodes.io shapes, trimmed to what the page reads.
const GEO = {
  TW93PZ: { postcode: 'TW9 3PZ', latitude: 51.476982, longitude: -0.285639, admin_district: 'Richmond upon Thames' },
  NW17PJ: { postcode: 'NW1 7PJ', latitude: 51.539, longitude: -0.1426, admin_district: 'Camden' },
  TW33QL: { postcode: 'TW3 3QL', latitude: 51.462735, longitude: -0.372535, admin_district: 'Hounslow' },
  EX11HS: { postcode: 'EX1 1HS', latitude: 50.722209, longitude: -3.530574, admin_district: 'Exeter' },
  // postcodes.io's real shape for the Isle of Man: a postcode with no map reference (tests/api-demo.mjs holds the same).
  IM11AD: { postcode: 'IM1 1AD', latitude: null, longitude: null },
  // Option C's quiet planes band (2026-11-07), from tests/fixtures/api-demo-env.json (saved 2026-11-05).
  SW59HP: { postcode: 'SW5 9HP', latitude: 51.489125, longitude: -0.190676, admin_district: 'Kensington and Chelsea' },
  M225RX: { postcode: 'M22 5RX', latitude: 53.3677, longitude: -2.2644, admin_district: 'Manchester' },
  // CONSTRUCTED, not a real postcode: a point 5 km out on Gatwick 26L's extended centreline,
  // given a London district so the page answers it. Every runway of Gatwick's record lacks a
  // glide angle, and no real covered postcode sits under one, so this is the only way to
  // reach the answer's "no glide path on record" sentence on purpose (section 11b).
  ZZ99GAP: { postcode: 'ZZ9 9GAP', latitude: 51.16029, longitude: -0.102, admin_district: 'Croydon' },
};
// Real /v1/environment shapes, captured 2026-10-03, keyed on the latitude the page sends.
const ENV = {
  '51.476982': { environment: { roadNoiseLdenDb: 53.1, roadNoiseWhoGuidelineDb: 53, no2AnnualMeanUgm3: 16.3, no2WhoGuidelineUgm3: 10, pm25AnnualMeanUgm3: 8.4, pm25WhoGuidelineUgm3: 5, aircraftNoiseLdenDb: 56.0, aircraftQuiet: 3.9, aircraftQuietCoverage: 'modelled', aircraftNoiseWhoGuidelineDb: 45 }, notices: [] },
  '51.539': { environment: { roadNoiseLdenDb: 74.7, roadNoiseWhoGuidelineDb: 53, no2AnnualMeanUgm3: 23.0, no2WhoGuidelineUgm3: 10, pm25AnnualMeanUgm3: 9.5, pm25WhoGuidelineUgm3: 5, aircraftQuietEstimated: 9.0, aircraftQuietBasis: 'flight-path geometry, not measured', aircraftQuietCoverage: 'city' }, notices: [] },
  '51.489125': { environment: { roadNoiseLdenDb: 71.8, roadNoiseWhoGuidelineDb: 53, no2AnnualMeanUgm3: 24.0, no2WhoGuidelineUgm3: 10, pm25AnnualMeanUgm3: 9.6, pm25WhoGuidelineUgm3: 5, aircraftQuietEstimated: 6.5, aircraftQuietBasis: 'flight-path geometry, not measured', aircraftQuietCoverage: 'city' }, notices: [] },
  '50.722209': { environment: { no2AnnualMeanUgm3: 8.0, no2WhoGuidelineUgm3: 10, pm25AnnualMeanUgm3: 5.6, pm25WhoGuidelineUgm3: 5, aircraftQuietEstimated: 10.0, aircraftQuietCoverage: 'outside' }, notices: [] },
  '51.16029': { environment: { no2AnnualMeanUgm3: 9.0, no2WhoGuidelineUgm3: 10, pm25AnnualMeanUgm3: 6.0, pm25WhoGuidelineUgm3: 5, aircraftQuietEstimated: 6.0, aircraftQuietBasis: 'flight-path geometry, not measured', aircraftQuietCoverage: 'city' }, notices: [] },
  // Captured 2026-10-27 (section 1z's planes retry).
  '51.462735': { environment: { roadNoiseLdenDb: 54.1, roadNoiseWhoGuidelineDb: 53, no2AnnualMeanUgm3: 19.1, no2WhoGuidelineUgm3: 10, pm25AnnualMeanUgm3: 8.9, pm25WhoGuidelineUgm3: 5, aircraftNoiseLdenDb: 61.8, aircraftQuiet: 0.7, aircraftQuietCoverage: 'modelled', aircraftNoiseWhoGuidelineDb: 45 }, notices: [] },
  '53.3677': { environment: { roadNoiseLdenDb: 60.2, roadNoiseWhoGuidelineDb: 53, no2AnnualMeanUgm3: 14.1, no2WhoGuidelineUgm3: 10, pm25AnnualMeanUgm3: 7.2, pm25WhoGuidelineUgm3: 5, aircraftNoiseLdenDb: 64.0, aircraftQuiet: 2.0, aircraftQuietCoverage: 'modelled', aircraftNoiseWhoGuidelineDb: 45 }, notices: [] },
};
// WITH THE PROVENANCE THE LIVE API SENDS (audit I-22, 2026-11-12). These shapes were captured on 3 Oct, before the API
// sent `provenance`, so no browser test ever drew the air fold's DEFRA model row (it joins only where the provenance calls
// the figure modelled). Each figure present gets the entry the live API gives it today; none is added for a figure absent.
for (const body of Object.values(ENV)) {
  const e = body.environment;
  const p = {};
  if (typeof e.roadNoiseLdenDb === 'number') p['environment.roadNoiseLdenDb'] = { sources: ['defra-noise-r4'], method: 'modelled', period: '2021' };
  for (const k of ['no2AnnualMeanUgm3', 'pm25AnnualMeanUgm3']) {
    if (typeof e[k] === 'number') p[`environment.${k}`] = { sources: ['defra-pcm'], method: 'modelled', resolution: '1 km grid', period: '2024' };
  }
  body.provenance = p;
}

const failures = [];
let checks = 0;
const ok = (cond, label, detail = '') => {
  checks++;
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${label}${cond || !detail ? '' : `: ${detail}`}`);
  if (!cond) failures.push(label + (detail ? `: ${detail}` : ''));
};

// The OS street-map trial: every request the page makes of api.os.uk, answered with a 1x1 PNG.
const osTiles = [];
const PNG_1PX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1366, height: 820 } });
// Named so a second context (the free report at 150% display scaling, section 18) answers the same way.
const OFFSITE = /^https?:\/\/(?!127\.0\.0\.1)/;
const stubOffsite = (route) => {
  const url = new URL(route.request().url());
  if (url.hostname === 'api.os.uk') {
    osTiles.push(url.href);
    return route.fulfill({ status: 200, contentType: 'image/png', body: PNG_1PX });
  }
  if (url.hostname === 'api.postcodes.io') {
    if (url.pathname.endsWith('/autocomplete')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 200, result: null }) });
    // Spaced or compact, as postcodes.io itself accepts both: the front page sends
    // TW93PZ and the street report sends TW9%203PZ.
    const key = decodeURIComponent(url.pathname.split('/').pop()).replace(/\s+/g, '').toUpperCase();
    const result = GEO[key] || null;
    return route.fulfill({ status: result ? 200 : 404, contentType: 'application/json', body: JSON.stringify({ status: result ? 200 : 404, result }) });
  }
  if (url.pathname.endsWith('/v1/environment')) {
    const body = ENV[url.searchParams.get('lat')];
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body || { error: 'unstubbed' }) });
  }
  return route.abort();
};
await context.route(OFFSITE, stubOffsite);
// ANSWER FIRST (2026-10-23): a plain visit opens on the example answer (#ans-example). Most of this file tests
// what the page does without it - the question over a faded map, which a visitor still gets whenever the
// example's lookup fails - so the front page is served naming a postcode with no point held for it, which ends
// the same way. Section 1z turns the real example back on and tests it.
let exampleOn = false;
const NO_EXAMPLE = 'ZZ0 0ZZ';
await context.route((url) => url.hostname === '127.0.0.1' && url.pathname === '/', async (route) => {
  const res = await route.fetch();
  const body = await res.text();
  const line = 'data-pc="TW9 3PZ" data-place="Kew" hidden>';
  if (!exampleOn && !body.includes(line)) ok(false, 'the front page carries its example line as this file expects (update the route above)');
  return route.fulfill({ response: res, body: exampleOn ? body : body.replace(line, `data-pc="${NO_EXAMPLE}" data-place="Kew" hidden>`) });
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
// Every file this run reads off the working tree, for the upload check at the end.
const fetched = new Set();
page.on('response', (res) => {
  const u = new URL(res.url());
  if (u.hostname === '127.0.0.1' && res.status() === 200) fetched.add(u.pathname);
});
const boroCount = () => page.locator('#map .boro').count();
const cardOpen = () => page.locator('#borough.is-open');
const answerOpen = () => page.locator('#answer.is-open');
// The twelve cities sit in the "Map: London" switch (front-page-v3): open it the way a visitor does, then choose.
const pickCity = async (p, key) => {
  if (!(await p.locator('#city-menu').evaluate((d) => d.open))) await p.locator('#city-menu summary').click();
  await p.locator(`#chips button[data-city="${key}"]`).click();
};
const waitMap = async () => { await page.waitForSelector('#map .boro', { timeout: 20000 }); await page.waitForTimeout(150); };

// 1. Landing: London, 33 council areas, each a keyboard-reachable button with a CSV row.
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await waitMap();
ok((await boroCount()) === 33, 'London lands with 33 council areas');
const labels = await page.locator('#map .boro').evaluateAll((els) => els.map((e) => [e.getAttribute('role'), e.getAttribute('tabindex'), e.getAttribute('aria-label')]));
ok(labels.every(([r, t]) => r === 'button' && t === '0'), 'every council area is role=button and in the tab order');
ok((await page.locator('#map').getAttribute('role')) !== 'img', 'the svg is not role=img (its children are buttons)');
// The SET of cities, not a count: New York became a chip on 2026-10-06 (it was a link out to
// the full map), and a count would only have said "one more".
const chipCities = (await page.locator('#chips button').evaluateAll((bs) => bs.map((b) => b.dataset.city))).sort().join(' ');
ok(
  chipCities === 'bayarea bristol leicester london manchester merseyside nyc southyorkshire teesside tyneandwear westmidlands westyorkshire' &&
    (await page.locator('#chips a').count()) === 0,
  'a chip for every city on the front page, New York included, and no link out',
  chipCities
);
await page.keyboard.press('Tab');
const onSkip = await page.evaluate(() => document.activeElement?.matches('a.skip[href="#pc"]'));
ok(onSkip, 'the first Tab reaches "Skip to the search" (audit I-5: the box was stop 56)');
// Enter only on the skip link: on anything else the first stop is a header link, and Enter would leave the page.
if (onSkip) await page.keyboard.press('Enter');
ok(onSkip && (await page.evaluate(() => document.activeElement?.id === 'pc')), 'and Enter on it lands in the search box');
// And without the skip link, Tab reaches the search before any council area
// (I-5): the panel came after the map in the page, so the map's thirty-odd
// controls came first, and on a phone focus order ran against visual order.
{
  await page.locator('a.brand').focus();
  let pcAt = -1, boroAt = -1;
  for (let i = 1; i <= 80 && (pcAt < 0 || boroAt < 0); i++) {
    await page.keyboard.press('Tab');
    const here = await page.evaluate(() => (document.activeElement?.id === 'pc' ? 'pc' : document.activeElement?.classList.contains('boro') ? 'boro' : ''));
    if (here === 'pc' && pcAt < 0) pcAt = i;
    if (here === 'boro' && boroAt < 0) boroAt = i;
  }
  ok(pcAt > 0 && (boroAt < 0 || pcAt < boroAt), 'Tab reaches the search box before any council area', `search at ${pcAt}, first area at ${boroAt}`);
}
// The postcode -> city lookup is the PREVIEW's own copy, so the 86 real postcodes.io spellings the live map is
// held to (tests/fixtures/postcodes-io-districts.json) are run through it too. It missed Barking and Dagenham.
const spellings = JSON.parse(await readFile(join(ROOT, 'tests', 'fixtures', 'postcodes-io-districts.json'), 'utf8')).districts;
const derived = await page.evaluate(async (ds) => {
  const engine = await import('/js/home-engine.mjs');
  if (typeof engine.cityOf !== 'function') return null;
  return ds.map((d) => ({ ...d, got: engine.cityOf(d.admin_district) }));
}, spellings);
const wrong = derived ? derived.filter((d) => d.got !== d.city) : [{ admin_district: 'the engine exports no cityOf', got: '' }];
ok(spellings.length >= 80 && wrong.length === 0, `all ${spellings.length} postcodes.io district spellings resolve to their own city (audit I-1)`, wrong.map((d) => `${d.admin_district} -> ${d.got}`).join('; '));

// 1b. TWO COLUMNS (front-page-v3 step 2, 2026-11-04; Bill's mock v8). It replaces "ask first", the question centred
// over a faded map: on a wide screen the question and the search sit on the left and the live map beside them, with
// nothing over it, from the first paint. Measured from the boxes, never from a class.
const heroState = () =>
  page.evaluate(() => {
    const panel = document.querySelector('.panel').getBoundingClientRect();
    const map = document.querySelector('.mapwrap').getBoundingClientRect();
    return {
      beside: panel.right <= map.left && panel.left < map.left,
      legend: getComputedStyle(document.querySelector('.legend')).visibility,
      mapOpacity: Number(getComputedStyle(document.querySelector('#map')).opacity),
      inert: document.querySelector('.mapwrap').inert === true,
    };
  });
await page.waitForFunction(() => getComputedStyle(document.querySelector('#map')).opacity === '1', null, { timeout: 3000 }).catch(() => {});
const before = await heroState();
ok(before.beside && before.legend === 'visible' && before.mapOpacity === 1 && !before.inert, 'on a wide screen the question sits beside a live map, nothing over it', JSON.stringify(before));
// WHERE THE SEARCH COVERS, before anyone types (2026-10-19): every UK region the API serves, its council
// areas adding up to the page's own figure, then New York and the Bay Area. Cardiff is the region the
// map's city buttons never named. scripts/build_coverage_strip.py --check holds the markup to the
// registry; this holds what a visitor sees.
// FOR DEVELOPERS (2026-10-19; three languages since front-page-v3, 2026-11-03): the open request a developer can
// paste, in curl, Python and JavaScript (tabs, js/dev-demo.mjs). All on the API host js/api-base.js holds
// (window.API_BASE), by lat and lon (the form /v1/environment answers; by postcode it is a 400), no key anywhere (the
// keyed score request moved to /api/ with the redesign), and Copy copies exactly the sample on show. The clipboard is
// stubbed: a headless browser has none to read back. (Changed by reading, not run, on the branch: run it before merging.)
{
  const dev = await page.evaluate(async () => {
    const copied = [];
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { copied.push(t); } } });
    const copy = () => document.querySelector('section.dev button.copy[data-copy]');
    copy()?.click();
    await new Promise((r) => setTimeout(r, 100));
    const status = document.getElementById('copy-status')?.textContent || '';
    document.getElementById('code-tab-py')?.click();
    const shownPy = document.getElementById('code-py')?.hidden === false && document.getElementById('code-curl')?.hidden === true;
    copy()?.click();
    await new Promise((r) => setTimeout(r, 100));
    document.getElementById('code-tab-curl')?.click();
    return {
      api: window.API_BASE || '',
      env: document.getElementById('dev-env')?.textContent || '',
      py: document.getElementById('dev-env-py')?.textContent || '',
      js: document.getElementById('dev-env-js')?.textContent || '',
      keyless: !/X-Api-Key/i.test(document.querySelector('section.dev')?.textContent || ''),
      copied,
      status,
      shownPy,
    };
  });
  ok(
    Boolean(dev.api) && dev.env === `curl '${dev.api}/v1/environment?lat=51.4790&lon=-0.2860'` &&
      dev.py.includes(`'${dev.api}/v1/environment'`) && dev.py.includes("params={'lat': 51.4790, 'lon': -0.2860}") &&
      dev.js.includes(`'${dev.api}/v1/environment?lat=51.4790&lon=-0.2860'`) && dev.keyless && dev.shownPy &&
      dev.copied.length === 2 && dev.copied[0] === dev.env && dev.copied[1] === dev.py && /^Copied/.test(dev.status),
    'the developer band shows the open request on the live API host in curl, Python and JavaScript, no key anywhere, and Copy copies exactly the sample on show',
    JSON.stringify({ api: dev.api, env: dev.env.slice(-50), py: dev.py.slice(0, 60), copied: dev.copied.length, status: dev.status, shownPy: dev.shownPy })
  );
  ok(await page.locator('#dev-run').isHidden(), 'with no example to show, the developers band stays the request alone');
}
// It is ONE LINE that opens the list: written out, the list made the card cover the whole faded map
// (the backdrop check below probed 0 points), so the summary is asserted visible and the list read open.
{
  const covers = await page.evaluate(() => {
    const el = document.querySelector('details.covers');
    if (!el) return null;
    const summary = el.querySelector('summary');
    const line = summary && summary.getBoundingClientRect().height > 0 && !el.open;
    el.open = true;
    const read = {
      visible: line,
      text: el.innerText,
      regions: [...el.querySelectorAll('li')].map((li) => [li.firstChild.textContent.trim(), Number(li.querySelector('b').textContent)]),
      // The page's own figure: THE coverage sentence, in the Questions band since front-page-v3 (the "Four ways" card's until then).
      figure: document.getElementById('cover-figure')?.textContent || '',
    };
    el.open = false; // closed again, so the checks that follow see the card as a visitor first does
    return read;
  });
  const fig = covers && /^(\d+)\s*council areas in (\d+) UK city regions/.exec(covers.figure);
  const total = covers ? covers.regions.reduce((s, [, n]) => s + n, 0) : 0;
  ok(
    Boolean(covers && fig) && covers.visible && covers.regions.length === Number(fig[2]) && total === Number(fig[1]) &&
      covers.regions.some(([name]) => name === 'Cardiff') && /Plus New York's \d+ boroughs and \d+ Bay Area cities\./.test(covers.text),
    "before any search one line offers where it covers, and opens to every UK region adding up to the page's own figure, then New York and the Bay Area",
    JSON.stringify(covers && { regions: covers.regions.length, total, figure: covers.figure.slice(0, 50) })
  );
}
// THE MAP IS LIVE FROM THE START. Asked of the BROWSER: a grid over every council area's box inside the window must
// reach the areas (only the map's own floating controls may stand over a few points), and each area takes focus.
const live = await page.evaluate(() => {
  // The keyboard steps above leave the page scrolled; an off-screen point hit-tests nothing.
  // 'instant': the page scrolls smoothly by default, and a smooth scroll would still be moving.
  window.scrollTo({ top: 0, behavior: 'instant' });
  const map = document.querySelector('#map').getBoundingClientRect();
  const boxes = [...document.querySelectorAll('#map .boro')].map((el) => el.getBoundingClientRect());
  let probed = 0;
  let hits = 0;
  for (let x = Math.max(map.left, 0) + 2; x < Math.min(map.right, innerWidth); x += 12) {
    for (let y = Math.max(map.top, 0) + 2; y < Math.min(map.bottom, innerHeight); y += 12) {
      if (!boxes.some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)) continue;
      probed++;
      if (document.elementFromPoint(x, y)?.closest?.('#map')) hits++;
    }
  }
  const areas = [...document.querySelectorAll('#map .boro')];
  const focusable = areas.filter((el) => {
    el.focus();
    return document.activeElement === el;
  }).length;
  document.activeElement?.blur?.();
  return { probed, hits, focusable, areas: areas.length };
});
ok(live.probed >= 40 && live.hits / live.probed > 0.9 && live.focusable === live.areas, 'the map takes the pointer and focus from the first paint', JSON.stringify(live));
// The first use, here by keyboard: Enter on a council area opens its card in the left column, the map beside it.
await page.locator('#map .boro').first().focus();
await page.keyboard.press('Enter');
await page.waitForSelector('#borough.is-open', { timeout: 5000 });
const after = await heroState();
ok(after.beside && after.legend === 'visible' && after.mapOpacity === 1, 'a council area opens its card in the left column, the map still beside it', JSON.stringify(after));

// 1c. Bill, 2026-10-06: the bar leads with the map as its one button and drops the Bay Area; the lead names what a
// search gives (since front-page-v3).
{
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await waitMap();
  const nav = await page.locator('header.top nav a').evaluateAll((as) => as.map((a) => [a.textContent.trim(), a.className]));
  ok(nav.length > 0 && !nav.some(([t]) => /Bay Area/.test(t)) && nav[0][0] === 'Full map' && nav[0][1].includes('nav-cta'), 'the bar leads with the full map as its button and no longer lists the Bay Area', JSON.stringify(nav));
  ok(/^Aircraft and road noise and air quality for your street, and flood risk for your area/.test(await page.locator('.panel .lead').textContent()), 'the lead says what a search gives');
  ok((await page.locator('#explore-map, .try, .is-intro').count()) === 0, 'the intro and its two ways out are gone');
  // The city switch names the map, opens the full map on the same city, and closes as a menu does.
  ok(!(await page.locator('#chips button').first().isVisible()), 'the twelve cities are folded into the switch until asked for');
  await pickCity(page, 'manchester');
  await page.waitForFunction(() => document.querySelector('#chips button[data-city="manchester"]')?.getAttribute('aria-pressed') === 'true', null, { timeout: 15000 });
  const sw = await page.evaluate(() => ({
    name: document.getElementById('city-name').textContent,
    open: document.getElementById('city-menu').open,
    href: document.getElementById('map-full').getAttribute('href'),
  }));
  ok(sw.name === 'Greater Manchester' && !sw.open && sw.href === '/map/?city=manchester', 'a chosen city names the switch, closes it, and "Open the full map" follows', JSON.stringify(sw));
  const afterChoice = await page.evaluate(() => document.activeElement?.tagName);
  ok(afterChoice === 'SUMMARY', 'choosing a city leaves focus on the switch, never on a hidden chip', String(afterChoice));
  await page.locator('#city-menu summary').click();
  await page.keyboard.press('Escape');
  const esc = await page.evaluate(() => ({ open: document.getElementById('city-menu').open, focus: document.activeElement?.tagName }));
  ok(!esc.open && esc.focus === 'SUMMARY', 'Escape closes the switch and leaves focus on it', JSON.stringify(esc));
  await page.locator('#city-menu summary').click();
  await page.locator('.panel h1').click();
  ok(!(await page.evaluate(() => document.getElementById('city-menu').open)), 'a click elsewhere closes the switch');
  // The pill leads to a band on this page, whichever way the band is reading.
  const pill = await page.locator('.news').getAttribute('href').catch(() => null);
  ok(pill === null || (pill === '#planes-band' && (await page.locator('#planes-band').count()) === 1), 'the "New" pill, while it shows, lands on the planes band', String(pill));
  // Every city is reachable however small the map: a narrow phone and a phone on its side, the first and last chips.
  for (const [w, h] of [[320, 568], [844, 360]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await waitMap();
    await page.locator('#city-menu summary').scrollIntoViewIfNeeded();
    await page.locator('#city-menu summary').click();
    const reach = await page.evaluate(() => {
      const list = document.getElementById('chips');
      return [...list.querySelectorAll('button')].map((b) => {
        b.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        // Measured after the scroll: scrolling moves the list and the map as well as the chip.
        const wrap = document.querySelector('.mapwrap').getBoundingClientRect();
        const box = list.getBoundingClientRect();
        const r = b.getBoundingClientRect();
        const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return el === b && r.top >= Math.max(box.top, wrap.top) - 1 && r.bottom <= Math.min(box.bottom, wrap.bottom) + 1;
      }).filter(Boolean).length;
    });
    ok(reach === 12, `every city can be reached at ${w}x${h}`, String(reach));
    // ...and a real tap on the last one lands, the way a thumb would reach it.
    await page.locator('#chips button[data-city="nyc"]').click();
    await page.waitForFunction(() => document.querySelector('#chips button[data-city="nyc"]')?.getAttribute('aria-pressed') === 'true', null, { timeout: 15000 });
  }
  await page.setViewportSize({ width: 1366, height: 820 });
  // "Search yours" brings the search back with Find areas open (its box is hidden there).
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await waitMap();
  await page.waitForSelector('.tabs[role="tablist"]:not([hidden])', { timeout: 15000 });
  await page.locator('#tab-find').click();
  await page.locator('.walk-yours a').evaluate((a) => a.click());
  const yours = await page.evaluate(() => ({ tab: document.getElementById('tab-check').getAttribute('aria-selected'), focus: document.activeElement?.id }));
  ok(yours.tab === 'true' && yours.focus === 'pc', '"Search yours" with Find areas open goes back to the search box', JSON.stringify(yours));
  // Back to the plain page: the steps below start from London.
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await waitMap();
}

// 2. Click Camden: the card opens with the CSV's score and components, and the URL says so.
await page.locator('#map .boro[aria-label^="Camden"]').click();
await page.waitForSelector('#borough.is-open', { timeout: 5000 });
const camden = csvRow('Camden');
const cardScore = await page.locator('#borough .score strong').textContent();
ok(cardScore === camden.score, 'Camden card prints the open data CSV score', `card ${cardScore}, CSV ${camden.score}`);
const bars = await page.locator('#borough .rows .row .val').allTextContents();
ok(bars.length === 5 && bars[0].startsWith(`${camden.quiet} /`) && bars[4].startsWith(`${camden.env} /`), 'five component bars match the CSV', bars.join(' | '));
const facts = await page.locator('#borough .facts dd').allTextContents();
ok(facts.some((f) => f.includes(Number(camden.avg_price_gbp).toLocaleString('en-GB'))) && facts.some((f) => f.startsWith(`${camden.crime_per_1000} offences`)), 'facts carry the price and crime figures', facts.join(' | '));
ok(facts.some((f) => f.includes(`${camden.flood_medium_or_high_pct}% of postcodes at medium or high`)), 'the card carries flood risk (the card promised it)');
const links = await page.locator('#borough .more a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
ok(links.includes('/area/london/camden/') && links.includes('/map/?city=london&borough=Camden'), 'links to the scorecard page and the full map at /map/', links.join(' '));
ok(await page.evaluate(() => location.search) === '?city=london&borough=Camden', 'URL carries ?city=&borough=');
ok((await page.locator('#map .boro.is-selected').getAttribute('aria-label')) === 'Camden: open its figures', 'the clicked area is highlighted');

// 3. Close returns focus to the search box; Escape closes too.
await page.locator('#borough-close').click();
ok((await cardOpen().count()) === 0, 'close button closes the card');
ok(await page.evaluate(() => document.activeElement?.id === 'pc'), 'close returns focus to the search box');
await page.locator('#map .boro[aria-label^="Hounslow"]').click();
await page.waitForSelector('#borough.is-open');
await page.keyboard.press('Escape');
ok((await cardOpen().count()) === 0, 'Escape closes the card');

// 4. Keyboard: focus a council area, Enter opens its card and moves focus into it.
await page.locator('#map .boro[aria-label^="Ealing"]').focus();
await page.keyboard.press('Enter');
await page.waitForSelector('#borough.is-open');
ok((await page.locator('#borough h2').textContent()) === 'Ealing', 'Enter on a focused council area opens it');
ok(await page.evaluate(() => document.activeElement?.tagName === 'H2'), 'focus moves to the card heading');
await page.keyboard.press('Escape');
const backTo = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.tagName || '');
ok((await cardOpen().count()) === 0 && backTo.startsWith('Ealing'), 'Escape from inside the card returns focus to the council area that opened it (audit M-17)', backTo);

// 5. Every council area in every UK city has a CSV row, so no card can say "not scored" by accident.
const missing = [];
let drawn = 0;
for (const key of ['london', 'manchester', 'westmidlands', 'westyorkshire', 'southyorkshire', 'merseyside', 'tyneandwear', 'bristol', 'leicester', 'teesside']) {
  await pickCity(page, key);
  await page.waitForFunction((k) => document.querySelector(`#chips button[data-city="${k}"]`)?.getAttribute('aria-pressed') === 'true' && document.querySelectorAll('#map .boro').length > 0, key);
  await page.waitForTimeout(200);
  const names = await page.locator('#map .boro').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label').replace(/: open its figures$/, '')));
  drawn += names.length;
  for (const n of names) if (!csvRow(n)) missing.push(`${key}/${n}`);
}
ok(drawn === 86 && missing.length === 0, `all ${drawn} drawn council areas have a CSV row (expected 86)`, missing.join(', '));
ok(await page.evaluate(() => location.search) === '?city=teesside', 'a city chip sets ?city=');

// 6. Approach-line tooltip names the airport and the glide; the toggle hides the lines; the noise toggle hides the picture.
await pickCity(page, 'london');
await page.waitForFunction(() => document.querySelectorAll('#map .boro').length === 33);
await page.waitForTimeout(200);
// Routes have no hit area (a wide one stole Hounslow's tap): move the mouse onto the midpoint of a final
// at the map's right-hand side, clear of the layer buttons.
const mid = await page.locator('#map .lines .final').evaluateAll((ls) => {
  const r = ls[0].ownerSVGElement.getBoundingClientRect();
  const mids = ls.map((l) => [(+l.getAttribute('x1') + +l.getAttribute('x2')) / 2, (+l.getAttribute('y1') + +l.getAttribute('y2')) / 2]);
  const [x, y] = mids.sort((p, q) => q[0] - p[0])[0];
  return { x: r.left + x, y: r.top + y };
});
await page.mouse.move(mid.x, mid.y);
await page.waitForTimeout(100);
const tipText = await page.locator('#tip').textContent();
ok(/Heathrow|London City/.test(tipText) && /glide path/.test(tipText), 'hovering a route names the airport, runway and glide', tipText);
// The lines are clipped to the city's outline while their geometry runs on to the last waypoint, so a
// pointer on a clipped stretch must not raise a tooltip for a line that is not drawn there.
const clipped = await page.locator('#map .lines .departure').evaluateAll((paths) => {
  const svgEl = paths[0].ownerSVGElement;
  const r = svgEl.getBoundingClientRect();
  for (const p of paths) {
    const pts = p.getAttribute('d').slice(1).split('L').map((s) => s.split(' ').map(Number));
    for (let i = 0; i + 1 < pts.length; i++) {
      for (const f of [0.25, 0.5, 0.75]) {
        const x = r.left + pts[i][0] + f * (pts[i + 1][0] - pts[i][0]);
        const y = r.top + pts[i][1] + f * (pts[i + 1][1] - pts[i][1]);
        if (x < r.left + 2 || x > r.right - 2 || y < r.top + 2 || y > r.bottom - 2) continue;
        if (document.elementFromPoint(x, y) === svgEl) return { x, y };
      }
    }
  }
  return null;
});
ok(clipped !== null, 'a departure has a stretch outside the outline to test against');
if (clipped) {
  await page.mouse.move(clipped.x, clipped.y);
  await page.waitForTimeout(100);
  ok(await page.locator('#tip').evaluate((t) => getComputedStyle(t).display === 'none'), 'no route tooltip where the route is clipped away', await page.locator('#tip').textContent());
}
ok((await page.locator('#map .lines .departure').count()) > 0, 'London draws its published departure routes too');
ok((await page.locator('#map .lines').evaluate((g) => getComputedStyle(g).pointerEvents)) === 'none', 'routes take no pointer events, so every tap reaches a borough');
await page.locator('#toggle-lines').click();
ok(await page.locator('#map .lines').evaluate((g) => getComputedStyle(g).display === 'none'), 'the approach toggle hides the lines');
await page.locator('#toggle-lines').click();
ok(await page.locator('#map .lines').evaluate((g) => getComputedStyle(g).display !== 'none'), 'and shows them again');
ok((await page.locator('#noise-image').count()) === 1, 'London draws its DEFRA noise picture');
await page.locator('#toggle-noise').click();
ok(await page.locator('#noise-image').evaluate((g) => getComputedStyle(g).display === 'none'), 'the noise toggle hides the picture');
await page.locator('#toggle-noise').click();

// 6a. THE TOOLTIP'S WORDS REACH A KEYBOARD AND A FINGER (2026-10-09, audit 2026-10-05 M-15). Route
// explanations were hover-only: a tap opens the council area's card and a key cannot reach a line.
// The card now lists the routes across the area. Opened here by KEYBOARD alone, on the area under
// the very point hovered above, and it must carry that tooltip's text exactly.
// ONE reader of the card's routes row, run in the desktop page here and the phone page below.
const readRouteRow = () => {
  const dt = [...document.querySelectorAll('#borough.is-open .facts dt')].find((d) => d.textContent === 'Flight routes');
  const dd = dt?.nextElementSibling;
  if (!dd) return null;
  const items = [...dd.querySelectorAll('li')];
  return { text: dd.textContent, items: items.map((li) => li.textContent), titled: items.every((li) => li.querySelector('b') && li.textContent.length > 40), open: dd.querySelector('details')?.open ?? null };
};
const routeCard = () => page.evaluate(readRouteRow);
const hoveredArea = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.boro')?.getAttribute('aria-label') || '', mid);
let keyed = null;
// A route midpoint that is not over a council area FAILS with that said, rather than a 30 s wait on no element.
if (hoveredArea) {
  await page.locator(`#map .boro[aria-label="${hoveredArea}"]`).focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('#borough.is-open');
  // Counted first, so a card without the list FAILS below rather than timing out here.
  if (await page.locator('#borough .routes-across summary').count()) {
    await page.locator('#borough .routes-across summary').focus();
    await page.keyboard.press('Enter');
  }
  keyed = await routeCard();
}
ok(Boolean(hoveredArea) && keyed?.open === true && keyed.items.includes(tipText), `by keyboard alone, ${hoveredArea.replace(/: open its figures$/, '') || '(no council area under the hovered route)'}'s card lists the hovered route in the tooltip's words`, JSON.stringify(keyed)?.slice(0, 300));
// Sutton: no drawn route crosses it, and the card must not read as "no aircraft here".
await page.locator('#map .boro[aria-label^="Sutton"]').focus();
await page.keyboard.press('Enter');
await page.waitForFunction(() => document.querySelector('#borough.is-open h2')?.textContent === 'Sutton');
const sutton = await routeCard();
ok(/^None of the routes on this map crosses it\./.test(sutton?.text || '') && /radar/.test(sutton.text), 'an area no drawn route crosses says so, and that radar-directed paths are not drawn', sutton?.text);
// ...and names the routes the record holds no line for (audit 2026-10-09 M-4): Gatwick's runway is
// 18 km from Sutton's southern edge, and its routes are not drawn.
ok(/Routes: Gatwick's are not drawn here\./.test(sutton?.text || ''), "Sutton's card says Gatwick's routes are not drawn, not that no route is near", sutton?.text);
// Trafford read "None of the routes on this map crosses it" under Manchester's departures, which are
// published only as charts (M-4). Its card must say so, as a postcode's answer there does (M-7).
await page.locator('#borough-close').click();
await pickCity(page, 'manchester');
await page.waitForFunction(() => document.querySelector('#chips button[data-city="manchester"]')?.getAttribute('aria-pressed') === 'true' && document.querySelectorAll('#map .boro').length === 10);
await page.locator('#map .boro[aria-label^="Trafford"]').focus();
await page.keyboard.press('Enter');
await page.waitForFunction(() => document.querySelector('#borough.is-open h2')?.textContent === 'Trafford');
const trafford = await routeCard();
ok(/Departure routes: Manchester's are published only as charts and are not drawn here\./.test(trafford?.text || ''), "Trafford's card says Manchester's departures are not drawn (audit 2026-10-09 M-4)", trafford?.text);
await page.locator('#borough-close').click();
// A city with no routes at all (South Yorkshire has no airport) prints no routes row.
await pickCity(page, 'southyorkshire');
await page.waitForFunction(() => document.querySelector('#chips button[data-city="southyorkshire"]')?.getAttribute('aria-pressed') === 'true' && document.querySelectorAll('#map .boro').length === 4);
await page.locator('#map .boro[aria-label^="Barnsley"]').focus();
await page.keyboard.press('Enter');
await page.waitForFunction(() => document.querySelector('#borough.is-open h2')?.textContent === 'Barnsley');
ok((await routeCard()) === null, 'a city with no routes on its map prints no routes row');
await page.locator('#borough-close').click();
await pickCity(page, 'london');
await page.waitForFunction(() => document.querySelectorAll('#map .boro').length === 33);
await page.waitForTimeout(200);

// 7. Zoom in scales the view; reset enables and returns to identity; marks keep their size.
ok(await page.locator('#zoom-reset').isDisabled(), 'reset is disabled at zoom 1');
await page.locator('#zoom-in').click();
await page.waitForTimeout(400);
const k1 = await page.locator('#map .view').evaluate((g) => /scale\(([\d.]+)\)/.exec(g.getAttribute('transform') || '')?.[1]);
ok(Number(k1) > 1.5, 'zoom in scales the view group', `k=${k1}`);
const apSize = await page.locator('#map .ap').first().evaluate((t) => parseFloat(t.getAttribute('font-size')));
ok(Math.abs(apSize * Number(k1) - 12) < 0.05, 'airport labels are counter-scaled to 12px on screen', `${apSize}px at k=${k1}`);
await page.locator('#zoom-reset').click();
await page.waitForTimeout(400);
const k0 = await page.locator('#map .view').evaluate((g) => /scale\(([\d.]+)\)/.exec(g.getAttribute('transform') || '')?.[1] ?? '1');
ok(Number(k0) === 1 && (await page.locator('#zoom-reset').isDisabled()), 'reset returns to zoom 1 and disables itself', `k=${k0}`);

// 7a. A slow outline file must not draw under another city's routes: choose Manchester, then London before it lands.
await page.route('**/data/manchester-boroughs.json', async (route) => { await new Promise((r) => setTimeout(r, 900)); await route.continue(); });
await pickCity(page, 'manchester');
await pickCity(page, 'london');
await page.waitForTimeout(1800);
const lateCount = await boroCount();
ok(lateCount === 33 && (await page.locator('#chips button[data-city="london"]').getAttribute('aria-pressed')) === 'true', 'a late outline file does not overwrite the city chosen after it', `${lateCount} council areas drawn`);
await page.unroute('**/data/manchester-boroughs.json');

// 8. A postcode on DEFRA's map: four rows, the runway line, the council-area line, the pin, the hand-off link.
// DEFRA's aircraft figure is MODELLED (a strategic noise map), never "measured": this check asserted "measured" until
// 2026-11-03, holding the wrong word in place (tests/test_public_wording.py now refuses "DEFRA, measured" too).
await page.fill('#pc', 'TW9 3PZ');
await page.press('#pc', 'Enter');
await page.waitForSelector('#answer.is-open', { timeout: 10000 });
const vals = await page.locator('#ans-rows .val').allTextContents();
ok(vals.length === 4 && vals[0].startsWith('56 dB') && vals[0].includes('DEFRA, modelled') && !/measured/i.test(vals[0]) && vals[1].startsWith('53.1 dB'),
  "a postcode on DEFRA's map renders four rows, the aircraft figure said to be DEFRA's model", vals.join(' | '));
const routes = await page.locator('#ans-routes').textContent();
ok((await page.locator('#status').textContent()) === 'Showing the figures for TW9 3PZ.', 'a found postcode is announced in the live region, not left silent (audit M-14)', await page.locator('#status').textContent());
// ONE decimal, as the full map and the street report print it. TW9 3PZ is ~10.2 km out, the
// distance at which this page used to switch to whole km and print "10 km" (2026-10-09).
ok(/Airport\s*Heathrow, \d+\.\d km to the (west|north-west|south-west)/.test(routes), 'the answer names the nearest airport on the map with distance (one decimal, like the map) and direction', routes);
ok(/Under the Heathrow 27[LR] final approach, .* aircraft at about [\d,]+ ft/.test(routes), 'Kew is reported under a Heathrow 27 final approach at a height', routes);
// The nearest station (Bill, 2026-10-06: "show it first"): worked out HERE with this test's own
// distance maths over data/stations.json, so the shared nearestStation() cannot pass by agreeing
// with itself. TW9 3PZ is at the stub's 51.476982, -0.285639.
{
  const stations = Object.values(JSON.parse(await readFile(join(ROOT, 'data', 'stations.json'), 'utf8'))).flat();
  const r = Math.PI / 180;
  const km = (s) => {
    const [lon, lat] = s.coords;
    const dLat = (lat - 51.476982) * r, dLon = (lon + 0.285639) * r;
    return 2 * 6371.0088 * Math.asin(Math.sqrt(Math.sin(dLat / 2) ** 2 + Math.cos(51.476982 * r) * Math.cos(lat * r) * Math.sin(dLon / 2) ** 2));
  };
  const near = stations.reduce((a, s) => (km(s) < km(a) ? s : a));
  const metres = Math.round(km(near) * 100) * 10;
  await page.waitForFunction(() => !document.getElementById('ans-station').hidden, null, { timeout: 10000 }).catch(() => {});
  const line = await page.locator('#ans-station').evaluate((p) => ({ hidden: p.hidden, text: p.textContent }));
  ok(
    !line.hidden && line.text === `Station${near.name}, ${metres} m in a straight line`,
    'the answer names the nearest station, as worked out independently from the station list',
    `${line.text} | expected ${near.name}, ${metres} m`
  );
  // Beyond 3 km nothing is said, never "no station near": the list holds stations inside the cities only.
  const scope = await page.evaluate(async () => {
    const m = await import('/js/street_report.mjs');
    const one = { x: [{ name: 'A', coords: [0, 0] }] };
    return { near: m.nearestStation(one, 0.01, 0)?.name ?? null, far: m.nearestStation(one, 0.05, 0) };
  });
  ok(scope.near === 'A' && scope.far === null, 'a station 1.1 km away is named; one 5.6 km away is not mentioned at all', JSON.stringify(scope));
  // The unit follows the ROUNDED distance (audit 2026-10-09 M-7): 0.995 km printed "1000 m".
  const dist = await page.evaluate(async () => {
    const { stationDistance } = await import('/js/street_report.mjs');
    return Object.fromEntries([0.65, 0.9949, 0.995, 0.9999, 1.0451, 1.4].map((k) => [k, stationDistance(k)]));
  });
  const wantDist = { 0.65: '650 m', 0.9949: '990 m', 0.995: '1.0 km', 0.9999: '1.0 km', 1.0451: '1.0 km', 1.4: '1.4 km' };
  ok(
    Object.entries(wantDist).every(([k, v]) => dist[k] === v),
    'a station distance never reads "1000 m": the unit follows the rounded figure, km from the raw one',
    JSON.stringify(dist)
  );
}
// 7z. THE LOWER HALF AS TILES (Bill's pick A, 2026-11-10; mock-up claude.ai/artifact/WjbLCMob4cqNPxVKHmMT1H): each Nearby
// tile's big figure is a figure from its OWN words (nearbyFigure(), never worked out again) and is drawn by CSS, so the
// words above stay what a reader and these tests read; the council line is a card whose chips stay inside it (the city
// switch's `.chips` once pulled them out, absolutely placed); the map hand-off is the one filled button.
{
  const tiles = await page.locator('#ans-nearby .fact:not([hidden])').evaluateAll((els) => els.map((e) => ({
    label: e.querySelector('.k')?.textContent, fig: e.dataset.fig || null, text: e.lastElementChild?.textContent || '',
    drawn: getComputedStyle(e, '::before').content,
  })));
  const withFig = tiles.filter((t) => t.fig);
  ok(withFig.length >= 3 && withFig.every((t) => t.text.includes(t.fig.replace(/^~/, ''))),
    "every Nearby tile's big figure is a figure from its own words", JSON.stringify(tiles));
  ok(tiles.some((t) => t.label === 'Airport' && /^\d+(\.\d+)? km$/.test(t.fig)) && tiles.some((t) => t.label === 'Station' && /^\d+(\.\d+)? k?m$/.test(t.fig)),
    'the airport and station tiles lead with their distance', JSON.stringify(tiles));
  ok(withFig.every((t) => t.drawn.includes(t.fig)), 'each figure is drawn by CSS, never added to the words', JSON.stringify(withFig.map((t) => t.drawn)));
  const card = await page.locator('#ans-area').evaluate((p) => {
    const box = p.getBoundingClientRect();
    return [...p.querySelectorAll('.area-chip')].map((c) => { const r = c.getBoundingClientRect(); return { text: c.textContent, inside: r.top >= box.top && r.bottom <= box.bottom && r.left >= box.left && r.right <= box.right }; });
  });
  ok(card.length === 2 && card.every((c) => c.inside) && /^Underflight [\d.]+ \/ 10$/.test(card[0].text),
    "the council card's two chips sit inside the card", JSON.stringify(card));
  const map = await page.locator('#ans-link').evaluate((a) => ({ bg: getComputedStyle(a).backgroundColor, h: Math.round(a.getBoundingClientRect().height) }));
  ok(map.bg !== 'rgba(0, 0, 0, 0)' && map.bg !== 'transparent' && map.h >= 44, 'the map hand-off is a filled button at least 44 px tall', JSON.stringify(map));
}
// Air measured nearby (ROADMAP "The plan for Breathe London", step 3; Bill, 2026-10-19: within 5 km,
// London shows the sensor AND the official monitor). Worked out HERE over the two data files with this
// test's own distance maths, as the station is, so the shared functions cannot pass by agreeing with
// themselves. From Kew the nearest sensor is in reach and the nearest official monitor is not.
const kmBetween = (lat1, lon1, lat2, lon2) => {
  const r = Math.PI / 180, dLat = (lat2 - lat1) * r, dLon = (lon2 - lon1) * r;
  return 2 * 6371.0088 * Math.asin(Math.sqrt(Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLon / 2) ** 2));
};
const sensorFile = JSON.parse(await readFile(join(ROOT, 'data', 'breathe-london-sensors.json'), 'utf8'));
const monitorFile = JSON.parse(await readFile(join(ROOT, 'data', 'aurn-sites.json'), 'utf8'));
const nearestTo = (sites, lat, lon) => sites.reduce((a, s) => (kmBetween(lat, lon, s.lat, s.lon) < kmBetween(lat, lon, a.lat, a.lon) ? s : a));
const airBlock = async () => {
  await page.waitForFunction(() => !document.getElementById('ans-air').hidden, null, { timeout: 10000 }).catch(() => {});
  // Since 2026-11-11 the fold says where each instrument stands as a chip and its notes as points; the readings
  // themselves are the chart and the Nearby tiles (#ans-air-near), so the place and distance are read from there.
  return page.evaluate(() => {
    const d = document.getElementById('ans-air');
    return {
      hidden: d.hidden,
      chips: [...d.querySelectorAll('.fold-chips span')].map((x) => x.textContent),
      notes: [...d.querySelectorAll('.fold-keys li span')].map((x) => x.textContent),
      near: document.getElementById('ans-air-near').textContent,
      links: [...d.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')]),
    };
  });
};
{
  const sensor = nearestTo(sensorFile.sites, 51.476982, -0.285639);
  const monitor = nearestTo(monitorFile.sites, 51.476982, -0.285639);
  const sensorKm = kmBetween(51.476982, -0.285639, sensor.lat, sensor.lon);
  const air = await airBlock();
  ok(
    !air.hidden && sensorKm <= 5 && air.chips.length === 1
      && air.chips[0].startsWith(`${sensor.name} sensor: ${sensor.classification.toLowerCase()}, ${Number(sensor.kerbDistanceM.toFixed(1))} m from the kerb`)
      && air.near.includes(`${sensor.name}, ${sensorKm.toFixed(1)} km`),
    'Kew names its nearest Breathe London sensor, as worked out independently from the sensor file: where it stands in the fold, how far in Nearby',
    `${JSON.stringify(air.chips)} ${air.near.slice(0, 120)} | expected ${sensor.name}, ${sensorKm.toFixed(1)} km`
  );
  // DEFRA'S MODEL ROW, DRAWN (audit I-22, 2026-11-12): the fixtures now carry the provenance the live API sends, so every
  // chart the fold draws (one per pollutant an instrument nearby measures) must carry the model's own row at the API's
  // figure for that pollutant (NO2 16.3, PM2.5 8.4). Until then no browser test ever drew it.
  const modelRows = await page.evaluate(() => [...document.querySelectorAll('#ans-air svg[data-air-chart]')].map((s) =>
    [s.dataset.airChart, s.querySelector('g[data-kind="model"]')?.dataset.value ?? null]));
  const KEW_MODEL = { no2: '16.3', pm25: '8.4' };
  ok(modelRows.length > 0 && modelRows.every(([p, v]) => v === KEW_MODEL[p]),
    "every chart in the air fold draws DEFRA's model row at the API's figure, as the provenance calls it modelled", JSON.stringify(modelRows));
  ok(
    kmBetween(51.476982, -0.285639, monitor.lat, monitor.lon) > 5 && !air.chips.some((c) => c.includes(' monitor: ')) && !air.near.includes(monitor.name),
    'the nearest official monitor is over 5 km from Kew, so it is not mentioned at all (never "none nearby")',
    `${monitor.name} ${kmBetween(51.476982, -0.285639, monitor.lat, monitor.lon).toFixed(1)} km`
  );
  ok(air.notes.some((n) => /can read higher than DEFRA's background figure/.test(n)) && air.notes.some((n) => /at least 75% of the hours/.test(n)),
    'a roadside sensor carries why it can read above the background, and the capture floor is stated, each as its own point', JSON.stringify(air.notes));
  ok(
    air.links.length === 1 && air.links[0][0] === sensorFile.attribution && air.links[0][1] === sensorFile.attributionLink,
    "the reading carries Breathe London's credit word for word, linked to breathelondon.org",
    JSON.stringify(air.links)
  );
  // Scope and staleness on the shared functions, on made-up rows: 0.01 degrees is 1.1 km, 0.05 is 5.6 km.
  const edge = await page.evaluate(async () => {
    const m = await import('/js/street_report.mjs');
    const file = { window: { to: '2026-09-30' }, attribution: 'a', attributionLink: 'b', sites: [{ name: 'A', lat: 0.01, lon: 0, no2: { mean: 20 }, pm25: null, classification: 'Kerbside' }] };
    const far = { ...file, sites: [{ ...file.sites[0], lat: 0.05 }] };
    const on = (day) => new Date(`${day}T12:00:00Z`);
    return {
      near: m.nearestSensor(file, 0, 0, on('2026-10-19'))?.name ?? null,
      far: m.nearestSensor(far, 0, 0, on('2026-10-19')),
      day45: m.nearestSensor(file, 0, 0, on('2026-11-14'))?.name ?? null,
      day46: m.nearestSensor(file, 0, 0, on('2026-11-15')),
    };
  });
  ok(
    edge.near === 'A' && edge.far === null && edge.day45 === 'A' && edge.day46 === null,
    'a sensor 1.1 km away is named and one 5.6 km away is not; a file 45 days past its window still shows, at 46 it is hidden, never shown as current',
    JSON.stringify(edge)
  );
}
// Option C (Bill, 2026-11-07): a visitor's own answer has the example's treatment, so the promises stay with it (they
// stepped aside until then); a council area's card still takes the panel (section 1z).
ok(await page.locator('.promises').isVisible() && await page.locator('.covers').isVisible(), 'the promises stay with a visitor\'s own answer, as with the example; the coverage line stays under the map');
// HAVE YOUR SAY and SPOTTED SOMETHING WRONG? (Bill, 2026-10-19). Kew's nearest airport is Heathrow, whose
// pages were verified: its two links and the CAA's portal, exactly as js/street_report.mjs holds them, so a
// link edited in one place and not the other reds here. The correction goes to support@ with the postcode.
{
  const { HAVE_YOUR_SAY, AIRSPACE_CHANGE, haveYourSay } = await import(pathToFileURL(join(ROOT, 'js', 'street_report.mjs')).href);
  // What haveYourSay() offers TODAY, so a dated link (Heathrow's consultation, until 22 Dec) leaving on its own
  // last day does not red this gate on the 23rd; the dates themselves are held just below.
  const want = [...haveYourSay({ scope: [{ code: 'LHR', dist: 3 }] }).links, AIRSPACE_CHANGE].map((l) => [l.text, l.href]);
  const lhr = { scope: [{ code: 'LHR', dist: 3 }] };
  const dated = HAVE_YOUR_SAY.LHR.filter((l) => l.until);
  const onLastDay = haveYourSay(lhr, new Date(`${dated[0]?.until}T23:59:00Z`)).links;
  const dayAfter = haveYourSay(lhr, new Date(Date.parse(`${dated[0]?.until}T00:00:00Z`) + 86400000)).links;
  ok(
    dated.length === 1 && /^https:\/\/www\.heathrow\.com\/expansion\/consultation$/.test(dated[0].href) &&
      onLastDay.includes(dated[0]) && !dayAfter.includes(dated[0]) && dayAfter.length === HAVE_YOUR_SAY.LHR.length - 1,
    "a dated link (Heathrow's consultation) shows to the end of its last day and is gone the day after, the rest kept",
    JSON.stringify({ dated: dated.map((l) => l.until), onLastDay: onLastDay.length, dayAfter: dayAfter.length })
  );
  // The airport whose ROUTE passes nearest, not the nearest airport (audit 2026-10-22, I-6): Battersea is
  // 1.1 km from Heathrow's 27L approach and nearer London City's runway, and was sent to London City. A route
  // from an airport whose pages are unverified gets no links, never another airport's.
  const battersea = { scope: [{ code: 'LCY', dist: 15.4 }, { code: 'LHR', dist: 18.5 }], finals: [{ code: 'LCY', dist: 9.2 }, { code: 'LHR', dist: 1.1 }], departures: [] };
  const gatwickRoute = { scope: [{ code: 'LGW', dist: 12 }, { code: 'LHR', dist: 20 }], finals: [{ code: 'LHR', dist: 6 }], departures: [{ code: 'LGW', dist: 0.4 }] };
  ok(
    haveYourSay(battersea)?.code === 'LHR' && haveYourSay(gatwickRoute) === null && haveYourSay({ scope: [{ code: 'LHR', dist: 3 }] })?.code === 'LHR',
    'have your say follows the route that passes nearest, falls back to the nearest airport, and never names an unverified airport\'s neighbour',
    JSON.stringify([haveYourSay(battersea)?.code, haveYourSay(gatwickRoute), haveYourSay({ scope: [{ code: 'LHR', dist: 3 }] })?.code])
  );
  const lines = await page.evaluate(() => {
    const read = (id) => {
      const el = document.getElementById(id);
      return el && { hidden: el.hidden, text: el.textContent, links: [...el.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')]) };
    };
    return { say: read('ans-say'), wrong: read('ans-wrong') };
  });
  ok(
    lines.say && !lines.say.hidden && JSON.stringify(lines.say.links) === JSON.stringify(want) && /airspace change process/.test(lines.say.text),
    "Kew's answer says where to have your say: Heathrow's verified pages (its consultation while open) and the CAA's airspace change portal",
    JSON.stringify(lines.say)
  );
  ok(
    lines.wrong && !lines.wrong.hidden && lines.wrong.links.length === 1 && lines.wrong.links[0][1] === `mailto:support@skyscore.co.uk?subject=${encodeURIComponent('Correction: TW9 3PZ')}`,
    'the answer offers a way to report a figure that looks wrong, addressed with the postcode',
    JSON.stringify(lines.wrong)
  );
}
const area = await page.locator('#ans-area').textContent();
const richmond = csvRow('Richmond upon Thames');
ok(area.includes('Richmond upon Thames') && area.includes(`Underflight ${richmond.score}`) && area.includes(`${richmond.flood_medium_or_high_pct}% of postcodes at medium or high flood risk`), 'the council-area line carries the CSV score and flood share', area);
ok((await page.locator('#map .pin').count()) === 1, 'a pin is drawn at the postcode');
ok((await page.locator('#ans-link').getAttribute('href')) === '/map/?city=london&postcode=TW9%203PZ', 'the hand-off link carries city and postcode to the full map at /map/');
ok(await page.evaluate(() => location.search) === '?city=london&postcode=TW9+3PZ', 'URL carries ?city=&postcode=');

// 8a. THE COUNTER SENDS NO POSTCODE (audit 2026-10-09 I-1). GoatCounter's own script sent `q: location.search`
// with every hit, so this very address (?city=london&postcode=TW9+3PZ) reached GoatCounter. js/count.mjs is
// the page's counter now: what it WOULD send, for a page view and for an event, is read here from the real
// module on a page whose address holds a postcode, a title changed after load, and a referrer with a query.
{
  const sent = await page.evaluate(async () => {
    const m = await import('/js/count.mjs');
    const before = document.title;
    document.title = 'TW9 3PZ - Underflight';
    const ctx = m.pageContext();
    const view = m.countUrl({}, { ...ctx, referrer: m.withoutQuery('https://underflight.app/map/?postcode=TW9+3PZ#x') });
    const event = m.countUrl({ path: 'event/front-search', title: 'front-search', event: true }, ctx);
    document.title = before;
    return { view, event, wired: typeof window.goatcounter?.count === 'function' };
  });
  const leaks = (u) => /TW9|postcode|city%3D|[?&]q=/i.test(u);
  const params = (u) => Object.fromEntries(new URL(u).searchParams);
  const v = params(sent.view);
  ok(
    sent.wired && !leaks(sent.view) && !leaks(sent.event) && v.p === '/' && v.r === 'https://underflight.app/map/' && !/TW9/.test(v.t),
    'the counter sends the path, the served title and a bare referrer: no postcode, no query (audit I-1)',
    JSON.stringify({ view: sent.view, event: sent.event })
  );
  ok(params(sent.event).e === 'true' && params(sent.event).p === 'event/front-search', 'an event is sent as an event, by name', sent.event);
  // OUTREACH LINKS STILL FILE UNDER THEIR CAMPAIGN (OUTREACH_DRAFTS.md "UTM convention"). The first version
  // of the counter sent no `q`, so utm_source=outreach-<org> never reached GoatCounter's Referrers tab. Only
  // the three tags pass: `ref` is the free report's reference and GoatCounter would read it as a source.
  const tagged = await page.evaluate(async () => {
    const m = await import('/js/count.mjs');
    const campaign = m.campaignQuery('?city=london&postcode=TW9+3PZ&ref=ab12cd34&made=2026-10-11&utm_source=outreach-landmark&utm_medium=email&utm_campaign=2026-10');
    return { campaign, view: m.countUrl({}, { ...m.pageContext(), campaign }), none: m.campaignQuery('?city=london&postcode=TW9+3PZ') };
  });
  ok(
    tagged.campaign === '?utm_source=outreach-landmark&utm_medium=email&utm_campaign=2026-10' &&
      new URL(tagged.view).searchParams.get('q') === tagged.campaign && !/TW9|postcode|ab12cd34|made/.test(tagged.view) && tagged.none === '',
    'a page view carries the outreach campaign tags and nothing else from the address',
    JSON.stringify(tagged)
  );
}
await page.locator('#ans-open-area').click();
await page.waitForSelector('#borough.is-open');
ok((await page.locator('#borough h2').textContent()) === 'Richmond upon Thames' && (await answerOpen().count()) === 0, '"Its figures" opens the council-area card and closes the answer');
ok((await page.locator('#map .pin').count()) === 0, 'the pin goes when the answer it marks is closed');

// 9. An ESTIMATED postcode: the row the mockup never rendered (it read aircraftQuiet; the API sends aircraftQuietEstimated).
// It sits among measurements, where a longer bar is worse, so it is printed as aircraft NOISE (10 minus the
// quiet score, as the extension does) and the bar must agree with the number beside it.
await page.fill('#pc', 'NW1 7PJ');
await page.press('#pc', 'Enter');
await page.waitForSelector('#answer.is-open', { timeout: 10000 });
const est = await page.locator('#ans-rows .row').first().textContent();
ok(/Aircraft noise/.test(est) && /1\.0 \/ 10/.test(est) && /estimate/.test(est), 'an estimated postcode renders the aircraft-noise estimate, labelled as one', est);
const estBar = await page.locator('#ans-rows .row').first().locator('.bar i').evaluate((i) => parseFloat(i.style.width));
ok(Math.abs(estBar - 10) < 0.01, 'the estimate\'s bar runs the same way as its number', `1.0 / 10 drawn at ${estBar}%`);
ok((await cardOpen().count()) === 0, 'a new search closes the card');
ok((await page.locator('#map .pin').count()) === 1, 'the estimated postcode is pinned');

// 10. A postcode outside every city: no pin (the previous search's included), no false quiet verdict, the
// status says so, and the city on screen does not change. Searched straight after a pinned postcode with no
// city switch between: a redraw would clear the old pin and hide whether the search did.
await page.fill('#pc', 'EX1 1HS');
await page.press('#pc', 'Enter');
await page.waitForFunction(() => document.querySelector('#ans-title')?.textContent === 'EX1 1HS', null, { timeout: 10000 });
const outside = await page.locator('#ans-rows .row').first().textContent();
ok(/not covered/.test(outside) && !/10\.0/.test(outside), 'outside coverage: aircraft row says not covered, never a 10/10', outside);
ok((await page.locator('#map .pin').count()) === 0, 'outside coverage: no pin on whichever city is on screen, nor the last search\'s');
ok(/outside the cities on the map/.test(await page.locator('#status').textContent()), 'outside coverage: the status says so');
ok((await page.locator('#ans-area').textContent()) === '' && (await page.locator('#ans-routes').textContent()) === '', 'outside coverage: no council-area or runway line is invented');
ok((await boroCount()) === 33, 'the map stayed on the city that was on screen');
ok(!(await page.locator('#ans-link').isVisible()), 'outside coverage: no "see the full picture on the map" link to a map it is not on (audit M-18)');
{
  // The vote names the council area postcodes.io returned, never the postcode (2026-10-13).
  const want = (await page.locator('#ans-want').isVisible()) ? await page.locator('#ans-want').textContent() : '';
  ok(/Want Exeter on the map\? Count my vote/.test(want) && !/EX1/i.test(want), 'outside coverage: a vote for the council area is offered, by name, without the postcode', want);
}
await pickCity(page, 'manchester');
await page.waitForFunction(() => document.querySelectorAll('#map .boro').length === 10);

// 11. A postcode in another city switches the map there.
await page.fill('#pc', 'M22 5RX');
await page.press('#pc', 'Enter');
await page.waitForSelector('#answer.is-open', { timeout: 10000 });
await pickCity(page, 'london');
await page.waitForFunction(() => document.querySelectorAll('#map .boro').length === 33);
await page.fill('#pc', 'M22 5RX');
await page.press('#pc', 'Enter');
await page.waitForFunction(() => document.querySelectorAll('#map .boro').length === 10 && document.querySelector('#answer.is-open'), null, { timeout: 10000 });
ok(/published only as charts and are not drawn here/.test(await page.locator('#ans-routes').textContent()), 'Manchester\'s undrawn departures are said, not left silent (audit M-7)', await page.locator('#ans-routes').textContent());
ok(/Airport\s*Manchester/.test(await page.locator('#ans-routes').textContent()), 'a Manchester postcode switches the map and names Manchester airport');
// Outside London no Breathe London line (the network is London's), and the official monitor within 5 km
// is named with DEFRA's credit; worked out independently, as for Kew.
{
  const monitor = nearestTo(monitorFile.sites, 53.3677, -2.2644);
  const km = kmBetween(53.3677, -2.2644, monitor.lat, monitor.lon);
  const air = await airBlock();
  ok(
    !air.hidden && !air.chips.some((c) => / sensor: /.test(c)) && !air.notes.some((n) => /Breathe London/.test(n)) && km <= 5 &&
      JSON.stringify(air.chips) === JSON.stringify([`${monitor.name} monitor: ${monitor.type.toLowerCase()}`]) &&
      air.near.includes(`${monitor.name}, ${km.toFixed(1)} km`) && air.near.includes(` in ${monitorFile.year}`),
    'a Manchester postcode names its nearest official monitor, and no Breathe London sensor',
    `${JSON.stringify(air.chips)} ${air.near.slice(0, 160)} | expected ${monitor.name}, ${km.toFixed(1)} km`
  );
  ok(air.links.length === 1 && air.links[0][0] === monitorFile.attribution && air.links[0][1] === monitorFile.licence, "the monitor's reading carries UK-AIR's credit word for word, linked to the OGL", JSON.stringify(air.links));
  // Manchester's airport pages have not been verified: no "have your say" line at all, never a guessed link;
  // the correction route is for every covered postcode.
  const say = await page.evaluate(() => ({ say: document.getElementById('ans-say')?.hidden, wrong: document.getElementById('ans-wrong')?.hidden }));
  ok(say.say === true && say.wrong === false, 'a Manchester postcode gets no unverified "have your say" link, but can still report a figure', JSON.stringify(say));
}

// 11a. A SLOWER EARLIER SEARCH MUST NOT OVERWRITE A LATER ONE (audit 2026-10-09 I-3). TW9 3PZ's lookup is
// held up; NW1 7PJ is searched while it waits, and answers first. Both are London, so the late TW9 lands on
// the city already on screen and goes straight to draw() and render(), which is what overwrote the answer.
{
  const slow = /api\.postcodes\.io\/postcodes\/TW93PZ/;
  await page.route(slow, async (route) => { await new Promise((r) => setTimeout(r, 1500)); return stubOffsite(route); });
  await page.fill('#pc', 'TW9 3PZ');
  await page.press('#pc', 'Enter');
  await page.waitForTimeout(300);
  await page.fill('#pc', 'NW1 7PJ');
  await page.press('#pc', 'Enter');
  await page.waitForFunction(() => document.querySelector('#ans-title')?.textContent === 'NW1 7PJ', null, { timeout: 10000 });
  await page.waitForTimeout(2000); // past the held-up TW9 3PZ answer
  const race = await page.evaluate(() => ({
    title: document.querySelector('#ans-title')?.textContent,
    where: document.querySelector('#ans-where')?.textContent,
    q: location.search,
    status: document.querySelector('#status')?.textContent,
    pins: document.querySelectorAll('#map .pin').length,
  }));
  ok(
    race.title === 'NW1 7PJ' && race.where === 'Camden' && race.q === '?city=london&postcode=NW1+7PJ' && race.status === 'Showing the figures for NW1 7PJ.' && race.pins === 1,
    'a slower earlier search does not overwrite the answer to a later one (audit I-3)',
    JSON.stringify(race)
  );
  await page.unroute(slow);
}

// 11b. A RUNWAY WITH NO GLIDE PATH ON RECORD IS A GAP, NOT "NO APPROACH" (audit 2026-10-09 I-5). The full map
// told Howard Beach, beside JFK 13R, "Not under a final approach"; the answer here would have named the
// nearest PUBLISHED approach instead. The constructed ZZ9 9GAP sits on Gatwick 26L's extended centreline.
await page.fill('#pc', 'ZZ9 9GAP');
await page.press('#pc', 'Enter');
await page.waitForFunction(() => document.querySelector('#ans-title')?.textContent === 'ZZ9 9GAP', null, { timeout: 10000 });
{
  const gapText = await page.locator('#ans-routes').textContent();
  ok(
    /In line with Gatwick runway 26L, on its extended centreline: the record gives no glide path for it, so no height is given here\./.test(gapText) && !/Nearest published approach/.test(gapText),
    'a home in line with a runway the record holds no glide path for is told so, not pointed at another approach (audit I-5)',
    gapText
  );
  // Gatwick's routes are not drawn, so routesText() says "Nearest airport", not "Nearest airport on the map", and the
  // Nearby list filed it under "Flight paths" beside the not-drawn line, with no Airport row (audit M-4, 2026-11-09).
  const facts = await page.locator('#ans-routes .fact').evaluateAll((rows) => rows.map((r) => [r.querySelector('.k')?.textContent, r.lastElementChild?.textContent]));
  ok(facts.some(([k, v]) => k === 'Airport' && /^Gatwick, /.test(v)) && !facts.some(([k, v]) => k === 'Flight paths' && /^Nearest airport/.test(v)),
    'an airport whose routes are not drawn is still listed as the Airport, and the gap stays under Flight paths (audit M-4)', JSON.stringify(facts));
}

// 11c. A THROTTLE OR A FAILED LOOKUP IS NEVER "NO FIGURES" (2026-11-07). API Gateway's own replies carry a CORS header
// since then (template.yaml GatewayResponses), so the page READS a throttle's 429 where its fetch used to fail outright;
// it carries `message`, never our `error`, and read as an answer it said "No figures for that spot": a claim about the
// place. Our own Lambda's replies keep their words (its 503 when its postcode lookup fails).
for (const [label, pc, status, body, words] of [
  ["a throttle (API Gateway's 429)", 'NW1 7PJ', 429, { message: 'Too Many Requests' }, 'The data is busy just now. Try again in a moment.'],
  ["a gateway failure (API Gateway's 502)", 'TW9 3PZ', 502, { message: 'Internal server error' }, 'Could not reach the data just now. Try again in a moment.'],
  ['our own failed lookup (the Lambda\'s 503)', 'EX1 1HS', 503, { error: 'The postcode lookup this route depends on is unavailable just now. Try again shortly.' }, 'The postcode lookup this route depends on is unavailable just now. Try again shortly.'],
]) {
  const env = /\/v1\/environment\?/;
  const answer = (route) => route.fulfill({ status, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(body) });
  await page.route(env, answer);
  await page.fill('#pc', pc);
  await page.press('#pc', 'Enter');
  await page.waitForFunction((w) => document.querySelector('#status')?.textContent === w, words, { timeout: 10000 }).catch(() => {});
  const said = await page.locator('#status').textContent();
  ok(said === words, `${label} is said as such, never as a place with no figures`, said);
  await page.unroute(env, answer);
}

// 11d. A POSTCODE WITH NO MAP REFERENCE (audit M-18, 2026-11-12): the Isle of Man's came back with a null latitude, the page
// sent lat=null to the API and showed its developer message. It is now said in /api/'s own words, and nothing is asked.
{
  const asked = [];
  const watch = (req) => { if (/\/v1\/environment\?/.test(req.url())) asked.push(req.url()); };
  page.on('request', watch);
  await page.fill('#pc', 'IM1 1AD');
  await page.press('#pc', 'Enter');
  const words = 'IM1 1AD has no map reference, so we cannot look it up on the map. Postcodes in the Isle of Man and the Channel Islands have none.';
  await page.waitForFunction((w) => document.querySelector('#status')?.textContent === w, words, { timeout: 10000 }).catch(() => {});
  const said = await page.locator('#status').textContent();
  page.off('request', watch);
  ok(said === words && asked.length === 0, 'a postcode with no map reference is said in plain words, and the API is not asked about a missing point', JSON.stringify({ said, asked }));
}

// 12. Place names: a borough opens its card (switching city), a Bay Area city opens the Bay Area, a city name switches.
await page.fill('#pc', 'Trafford');
await page.press('#pc', 'Enter');
await page.waitForSelector('#borough.is-open', { timeout: 10000 });
ok((await page.locator('#borough h2').textContent()) === 'Trafford' && (await boroCount()) === 10, 'a borough name opens its card');
await page.fill('#pc', 'camden');
await page.press('#pc', 'Enter');
await page.waitForFunction(() => document.querySelector('#borough h2')?.textContent === 'Camden' && document.querySelectorAll('#map .boro').length === 33, null, { timeout: 10000 });
ok(true, 'a borough name in another city switches the map and opens its card');
// Audit 2026-10-22 M-9: the coverage line lists Nottingham and Greater Norwich (the API scores them; this map
// does not draw them), and the search answered "not found" for both, under the line that had just named them.
for (const [typed, areas] of [['Nottingham', 'Broxtowe, City of Nottingham, Gedling or Rushcliffe'], ['Greater Norwich', 'Broadland, Norwich or South Norfolk']]) {
  await page.fill('#pc', typed);
  await page.press('#pc', 'Enter');
  // Poll for the answer itself: a name with no digit first waits on the Bay Area places file, and the status
  // never says "Looking it up" for a name, so waiting for that to clear passed at once and read an empty line
  // under load (preflight, 2026-10-23).
  await page.waitForFunction(() => /not drawn on this map yet|not found/.test(document.getElementById('status').textContent), null, { timeout: 15000 }).catch(() => {});
  const said = await page.locator('#status').textContent();
  ok(said.includes('not drawn on this map yet') && said.includes(`(${areas})`) && !said.includes('not found'),
    `a region the coverage line lists but the map does not draw (${typed}) is named as covered, with its council areas (audit M-9)`, said);
}
await page.fill('#pc', 'Palo Alto');
await page.press('#pc', 'Enter');
await page.waitForFunction(() => document.querySelector('#borough h2')?.textContent === 'Palo Alto', null, { timeout: 15000 });
const fact = (label) => page.locator('#borough .facts div', { has: page.locator('dt', { hasText: label }) }).locator('dd').textContent();
const paloField = await fact('Nearest airfield');
ok(/^Palo Alto \(KPAO\), [\d.]+ km to the/.test(paloField), 'Palo Alto card names its own airfield as the nearest (audit I-2: it named SJC)', paloField);
ok(/^SJC 12R, [\d.]+ km to the/.test(await fact('Nearest of SFO, OAK and SJC')), 'and SJC 12R as the nearest of the three airports whose routes are drawn', await fact('Nearest of SFO, OAK and SJC'));
{
  // 2026-11-07 (Bill): the Bay Area's cards are scored, from data/us-bayarea-front.json, the engine's own rows,
  // with the US-scales line and each input's source and year. Read from the file, never a typed score.
  const front = JSON.parse(await readFile(join(ROOT, 'data', 'us-bayarea-front.json'), 'utf8'));
  const palo = front.rows.find((r) => r.borough === 'Palo Alto');
  const crime = palo.facts.find(([label]) => label === 'Crime');
  const card = (await page.locator('#borough').innerText()).replace(/\s+/g, ' ');
  const scoreShown = (await page.locator('#borough .score strong').textContent()).trim();
  ok(scoreShown === Number(palo.score).toFixed(1) && card.includes(front.us_scales) && (await fact('Crime')).includes(crime[2]) && !/Not scored/.test(card),
    "Palo Alto's card carries the engine's score, the US-scales line, and each input with its source and year", `${scoreShown} / ${card.slice(0, 160)}`);
  // The answer first (Bill's pick A, 2026-11-26): the hero's heading says the city's headline while its card is open, at the
  // heading's own size (a card without one shrinks it to 22px), each compared share is a row against California's, and the
  // heading gives way to the question when the card closes.
  const said = await page.evaluate(() => {
    const h1 = document.querySelector('.panel h1');
    const a = h1.querySelector('.h1-a');
    return { lead: a && !a.hidden ? a.textContent : null, size: parseFloat(getComputedStyle(h1).fontSize), rows: document.querySelectorAll('#borough .rows.vs-ca .row').length };
  });
  ok(Boolean(palo.answer.lead) && said.lead === palo.answer.lead && said.size > 22 && said.rows === palo.answer.compare.length,
    "Palo Alto's card puts its headline in the hero's heading, full size, and a row per share against California's", JSON.stringify({ said, want: palo.answer.lead }));
  await page.locator('#borough-close').click();
  const after = await page.evaluate(() => ({ lead: document.querySelector('.panel h1 .h1-a:not([hidden])')?.textContent || null, has: document.querySelector('.panel h1').classList.contains('has-lead') }));
  ok(after.lead === null && !after.has, 'closing the card gives the heading back to the question', JSON.stringify(after));
  await page.fill('#pc', 'Palo Alto');
  await page.press('#pc', 'Enter');
  await page.waitForFunction(() => document.querySelector('#borough.is-open h2')?.textContent === 'Palo Alto', null, { timeout: 15000 });
  // Audit I-5, 2026-11-27: the "At a glance" verdicts ("Poor", "Low") were drawn by CSS alone (content: attr(data-fig)
  // / "", empty alt text) and in none of the tile's words, so a screen reader never heard them (WCAG 1.3.1, F87).
  const glance = await page.evaluate(() => [...document.querySelectorAll('#borough .bay-glance .fact[data-fig]')]
    .map((f) => ({ fig: f.dataset.fig, words: f.textContent.replace(/\s+/g, ' ').trim() })));
  ok(glance.length >= 2 && glance.every((g) => g.words.includes(g.fig)),
    "every Bay Area glance tile's verdict is in its words, not only drawn by CSS (audit I-5)", JSON.stringify(glance));
  // Audit M-7, 2026-11-27: the card's headline went into the hero's heading silently; it is said in #lead-said, as a
  // postcode's lead is.
  const leadSaid = await page.evaluate(() => document.getElementById('lead-said')?.textContent || '');
  ok(leadSaid === `${palo.answer.lead}.`, "opening a Bay Area city's card says its headline in #lead-said (audit M-7)",
    JSON.stringify({ leadSaid, want: palo.answer.lead }));
}
// The Bay Area's lines are the GENERATED routes file's (2026-10-07), the same records the live map
// draws: so the map draws one path per record of each kind, arrivals included, and nothing from the
// raw FAA record (which drew finals as <line> elements and whole departures, and no arrivals).
{
  const file = JSON.parse(await readFile(join(ROOT, 'data', 'us-bayarea-routes.json'), 'utf8'));
  const want = { final: 0, departure: 0, arrival: 0 };
  for (const r of file.routes) want[r.kind]++;
  const got = await page.evaluate(() => ({
    final: document.querySelectorAll('#map .lines path.final').length,
    departure: document.querySelectorAll('#map .lines path.departure').length,
    arrival: document.querySelectorAll('#map .lines path.arrival').length,
    rawFinals: document.querySelectorAll('#map .lines line.final').length,
  }));
  ok(
    want.arrival > 0 && got.final === want.final && got.departure === want.departure && got.arrival === want.arrival && got.rawFinals === 0,
    'the Bay Area draws every route in data/us-bayarea-routes.json, arrivals included, and none from the raw FAA record',
    JSON.stringify({ want, got })
  );
}
const BTS = ['#FFC107', '#FF8000', '#FF0000', '#FF3399', '#A300CC', '#5200CC', '#0000FF'];
const rampHex = () => page.locator('#ramp b').evaluateAll((bs) => bs.map((b) => '#' + getComputedStyle(b).backgroundColor.match(/\d+/g).slice(0, 3).map((v) => (+v).toString(16).padStart(2, '0')).join('').toUpperCase()));
ok(JSON.stringify(await rampHex()) === JSON.stringify(BTS), "the Bay Area legend ramp is BTS's seven colours, the picture it sits over (audit M-11)", (await rampHex()).join(' '));
await page.fill('#pc', 'Livermore');
await page.press('#pc', 'Enter');
await page.waitForFunction(() => document.querySelector('#borough h2')?.textContent === 'Livermore', null, { timeout: 10000 });
const liv = await fact('Nearest airfield');
ok(/^Livermore Municipal \(KLVK\), [\d.]+ km/.test(liv) && /none within 30 km/.test(await fact('Nearest of SFO, OAK and SJC')), 'Livermore names its own airport, and says the three drawn airports are all further than 30 km', liv);
ok((await page.locator('#chips button[data-city="bayarea"]').getAttribute('aria-pressed')) === 'true', 'the Bay Area chip is pressed');
// A Bay Area ZIP opens its city with the ZIP's own pin, and says how much of the ZIP is in that city.
const zipFact = (label) => page.locator('#borough .facts div', { has: page.locator('dt', { hasText: label }) }).locator('dd').textContent();
const searchZip = async (code, heading) => {
  await page.fill('#pc', code);
  await page.press('#pc', 'Enter');
  await page.waitForFunction((h) => document.querySelector('#borough.is-open h2')?.textContent === h, heading, { timeout: 10000 });
};
await searchZip('94301', 'Palo Alto');
ok(/^In Palo Alto\./.test(await zipFact('ZIP 94301')) && /Nearest airport on the map: (SJC|SFO|OAK)/.test(await zipFact('At its centre')) && /^Palo Alto \(KPAO\)/.test(await zipFact('Nearest airfield')), 'ZIP 94301 opens Palo Alto, says it is in it, and names the nearest runway from its centre', `${await zipFact('ZIP 94301')} | ${await zipFact('At its centre')}`);
// The Census centre point and the drawn outline are two sources: the pin must land on the city it names.
const underPin = await page.locator('#map .pin').evaluate((c) => {
  const r = c.getBoundingClientRect();
  return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.getAttribute('aria-label') || '';
});
ok((await page.locator('#map .pin').count()) === 1 && underPin.startsWith('Palo Alto'), 'the ZIP\'s pin is drawn, inside the city the ZIP is said to be in', underPin);
ok(await page.evaluate(() => location.search) === '?city=bayarea&postcode=94301', 'URL carries ?city=bayarea&postcode=<ZIP>');
await searchZip('95014', 'Cupertino');
ok(/^96% of its residents live in Cupertino; 3% in San Jose\./.test(await zipFact('ZIP 95014')), 'a ZIP that is mostly hills is named by its residents (96% Cupertino), not its land (44%), with the share said', await zipFact('ZIP 95014'));
// 94010, the case that set the rule (2026-10-23): its land is mostly Hillsborough's, 71% of its residents live in Burlingame.
await searchZip('94010', 'Burlingame');
ok(/^71% of its residents live in Burlingame; 26% in Hillsborough\./.test(await zipFact('ZIP 94010')), 'a ZIP opens the city where most of its residents live, and names the next one with its share', await zipFact('ZIP 94010'));
await searchZip('94305', 'ZIP 94305');
ok(/^In Stanford, an unincorporated community\./.test(await zipFact('ZIP 94305')), 'a ZIP in a community the map does not draw gets its own card and names the community', await zipFact('ZIP 94305'));
await searchZip('94074', 'ZIP 94074');
ok(/^In no city\./.test(await zipFact('ZIP 94074')) && /San Mateo County/.test(await page.locator('#borough .where').textContent()), 'a ZIP in no city says so and names its county');
// A ZIP outside the four counties: a sentence, and nothing else moves (no pin, no card, the city stays).
await page.fill('#pc', '90210');
await page.press('#pc', 'Enter');
await page.waitForFunction(() => /not a ZIP in the four Bay Area counties/.test(document.querySelector('#status')?.textContent || ''), null, { timeout: 10000 });
ok((await page.locator('#map .pin').count()) === 0 && (await cardOpen().count()) === 0 && (await page.locator('#chips button[data-city="bayarea"]').getAttribute('aria-pressed')) === 'true', 'a ZIP outside the four counties gets a sentence: no pin, no card, the map stays put');
await page.fill('#pc', 'Cardiff');
await page.press('#pc', 'Enter');
await page.waitForFunction(() => document.querySelector('#borough h2')?.textContent === 'Cardiff', null, { timeout: 10000 });
ok(/Not on the map: figures only/.test(await page.locator('#borough .where').textContent()), 'an API-only council area shows its figures and says it is not on the map');
// The air-quality ratio is the WORSE of NO2 and fine particles, so the card must not print it as NO2's.
// Cardiff holds the ratio and neither concentration; City of Bristol holds both.
const airFact = () => page.locator('#borough .facts div', { has: page.locator('dt', { hasText: 'Air quality' }) }).locator('dd').textContent();
const cardiff = csvRow('Cardiff');
const cardiffAir = await airFact();
ok(cardiffAir.includes(`${cardiff.air_quality_who_ratio}×`) && !/\(\s*(µg|\))/.test(cardiffAir) && !/NO₂ at/.test(cardiffAir), 'a ratio with no concentrations prints no empty brackets', cardiffAir);
await page.fill('#pc', 'City of Bristol');
await page.press('#pc', 'Enter');
await page.waitForFunction(() => document.querySelector('#borough h2')?.textContent === 'City of Bristol', null, { timeout: 10000 });
const bristol = csvRow('City of Bristol');
const bristolAir = await airFact();
ok(bristolAir.includes(`${bristol.air_quality_who_ratio}×`) && bristolAir.includes(bristol.no2_ugm3) && bristolAir.includes(bristol.pm25_ugm3) && !/NO₂ at/.test(bristolAir), 'the air-quality fact names both pollutants and claims the ratio for neither', bristolAir);
await page.fill('#pc', 'West Midlands');
await page.press('#pc', 'Enter');
await page.waitForFunction(() => document.querySelectorAll('#map .boro').length === 7, null, { timeout: 10000 });
ok(true, 'a city name switches the map');

// 12b. NEW YORK ON THE FRONT PAGE (Bill, 2026-10-06: "show on the main screen instead of going to the
// full map"). A chip, not a link out; its five boroughs, the FAA's routes for its four airports and the
// US DOT's picture; and a card that is the score engine's row (scripts/build_nyc_front.py --check holds
// the file to the engine), in dollars, saying its figures are curated and not comparable with the UK's.
{
  const nycDoc = JSON.parse(await readFile(join(ROOT, 'data', 'us-nyc.json'), 'utf8'));
  const nycChip = page.locator('#chips button[data-city="nyc"]');
  ok((await nycChip.count()) === 1 && (await page.locator('#chips a[href*="city=nyc"]').count()) === 0, 'New York is a city chip, not a link out to the full map');
  await pickCity(page, 'nyc');
  await page.waitForFunction(
    () => document.querySelector('#chips button[data-city="nyc"]')?.getAttribute('aria-pressed') === 'true' && document.querySelectorAll('#map .boro').length === 5,
    null,
    { timeout: 15000 }
  );
  const nycMap = await page.evaluate(() => ({
    finals: document.querySelectorAll('#map .lines .final').length,
    // The label's own text node: its <title> child carries the airport's name as well.
    airports: [...document.querySelectorAll('#map text.ap')].map((t) => t.childNodes[0].nodeValue.trim()).sort(),
    picture: document.getElementById('noise-image')?.getAttribute('href'),
  }));
  ok(
    nycMap.finals > 0 && JSON.stringify(nycMap.airports) === JSON.stringify(['EWR', 'JFK', 'LGA', 'TEB']) && nycMap.picture === `/data/${nycDoc.noise.file}`,
    "New York draws its five boroughs, the FAA's final approaches for JFK, LaGuardia, Newark and Teterboro, and the US DOT's noise picture",
    JSON.stringify(nycMap)
  );
  // New York's lines are its GENERATED routes file's too (2026-10-07), the Bay Area's derivation run
  // for its four airports. Reached here straight after the Bay Area, so a New York that kept the Bay
  // Area's file (state.usRoutes is shared) draws the wrong counts and fails.
  {
    const file = JSON.parse(await readFile(join(ROOT, 'data', 'us-nyc-routes.json'), 'utf8'));
    const want = { final: 0, departure: 0, arrival: 0 };
    for (const r of file.routes) want[r.kind]++;
    const got = await page.evaluate(() => ({
      final: document.querySelectorAll('#map .lines path.final').length,
      departure: document.querySelectorAll('#map .lines path.departure').length,
      arrival: document.querySelectorAll('#map .lines path.arrival').length,
      rawFinals: document.querySelectorAll('#map .lines line.final').length,
    }));
    ok(
      want.arrival > 0 && got.final === want.final && got.departure === want.departure && got.arrival === want.arrival && got.rawFinals === 0,
      'New York draws every route in data/us-nyc-routes.json, arrivals included, and none from the raw FAA record',
      JSON.stringify({ want, got })
    );
  }
  ok(JSON.stringify(await rampHex()) === JSON.stringify(BTS), "New York's legend ramp is the US DOT's seven colours, the picture it sits over", (await rampHex()).join(' '));
  await page.fill('#pc', 'Brooklyn');
  await page.press('#pc', 'Enter');
  await page.waitForFunction(() => document.querySelector('#borough h2')?.textContent === 'Brooklyn', null, { timeout: 10000 });
  const bk = nycDoc.rows.find((r) => r.borough === 'Brooklyn');
  const card = await page.locator('#borough').evaluate((c) => ({
    where: c.querySelector('.where')?.textContent || '',
    score: c.querySelector('.score strong')?.textContent,
    text: c.textContent,
    scorecard: c.querySelector('a[href^="/area/"]')?.getAttribute('href'),
    prices: [...c.querySelectorAll('.facts dt')].filter((d) => d.textContent === 'Average price').length,
  }));
  ok(
    card.score === Number(bk.score).toFixed(1) &&
      /^Borough of New York City/.test(card.where) &&
      card.text.includes(`$${Number(bk.avg_price_usd).toLocaleString('en-US')}`) &&
      !/£/.test(card.text) &&
      card.prices === 1 &&
      /not comparable/.test(card.text) &&
      card.scorecard === '/area/nyc/brooklyn/',
    "Brooklyn's card is the engine's row: its score, its price in dollars (one price line, no pounds), the curated-and-not-comparable note, and its scorecard",
    JSON.stringify({ ...card, text: card.text.slice(0, 160) })
  );
  ok((await page.evaluate(() => location.search)) === '?city=nyc&borough=Brooklyn', 'the URL names New York and Brooklyn', await page.evaluate(() => location.search));
  // A UK card is unchanged by the dollar line: one price, in pounds.
  await page.fill('#pc', 'Camden');
  await page.press('#pc', 'Enter');
  await page.waitForFunction(() => document.querySelector('#borough h2')?.textContent === 'Camden', null, { timeout: 10000 });
  const camden = await page.locator('#borough .facts').evaluate((f) => ({
    prices: [...f.querySelectorAll('dt')].filter((d) => d.textContent === 'Average price').length,
    pounds: /£/.test(f.textContent),
    dollars: /\$/.test(f.textContent),
  }));
  ok(camden.prices === 1 && camden.pounds && !camden.dollars, 'a UK card still shows one price, in pounds', JSON.stringify(camden));
  // And a link straight to New York opens it.
  await page.goto(`${BASE}?city=nyc&borough=Staten%20Island`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('#borough h2')?.textContent === 'Staten Island', null, { timeout: 20000 });
  ok((await nycChip.getAttribute('aria-pressed')) === 'true', '?city=nyc&borough= boots New York with the card open');
}

// 13. Deep links boot into the state the URL names.
await page.goto(`${BASE}?city=manchester&borough=Trafford`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#borough.is-open', { timeout: 20000 });
ok((await page.locator('#borough h2').textContent()) === 'Trafford' && (await boroCount()) === 10, '?city=&borough= boots with the card open');
await page.goto(`${BASE}?city=manchester&borough=Camden`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#borough.is-open', { timeout: 20000 });
const mismatchWhere = await page.locator('#borough .where').textContent();
ok((await boroCount()) === 33 && !/Not on the map/.test(mismatchWhere), 'a council area in the URL opens on its own city, whatever ?city= says', `${await boroCount()} areas drawn; "${mismatchWhere}"`);
await page.goto(`${BASE}?postcode=TW9+3PZ`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#answer.is-open', { timeout: 20000 });
ok((await page.locator('#ans-title').textContent()) === 'TW9 3PZ' && (await page.inputValue('#pc')) === 'TW9 3PZ', '?postcode= runs the search on load');
// A link that names a city came for that city's map: it opens on the tool, chips showing,
// not the question over a faded map. A city it cannot open is not a city, so it does not.
await page.goto(`${BASE}?city=teesside`, { waitUntil: 'domcontentloaded' });
await waitMap();
ok((await page.locator('#city-name').textContent()) === 'Teesside', '?city=teesside opens on the tool, not the opening question');
await page.goto(`${BASE}?city=constructor`, { waitUntil: 'domcontentloaded' });
await waitMap();
ok((await boroCount()) === 33 && !/could not load/.test(await page.locator('#status').textContent()), '?city=constructor opens London, not a map that cannot load (audit M-6)');
await page.goto(`${BASE}?city=bayarea&postcode=94612`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => document.querySelector('#borough.is-open h2')?.textContent === 'Oakland', null, { timeout: 20000 });
ok((await page.locator('#map .pin').count()) === 1 && (await page.locator('#chips button[data-city="bayarea"]').getAttribute('aria-pressed')) === 'true', 'a ZIP in the URL boots the Bay Area with its city open and its pin drawn');

// 14. A phone: the card scrolls into view on a tap and the controls sit inside the viewport.
await page.setViewportSize({ width: 390, height: 844 });
// "not held here" is a note, not a value: on a phone it ran 17px past its row
// (audit M-19). Exeter's stub has no road reading, so its answer carries it.
{
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await waitMap();
  await page.fill('#pc', 'EX1 1HS');
  await page.press('#pc', 'Enter');
  await page.waitForSelector('#answer.is-open', { timeout: 15000 });
  const spill = await page.evaluate(() => {
    const row = [...document.querySelectorAll('#ans-rows .row')].find((r) => /not held here/.test(r.textContent));
    if (!row) return null;
    const range = document.createRange();
    range.selectNodeContents(row.querySelector('.val'));
    return Math.round(range.getBoundingClientRect().right - row.getBoundingClientRect().right);
  });
  ok(spill !== null && spill <= 0, 'on a phone, "not held here" stays inside its row (audit M-19)', spill === null ? 'no such row' : `${spill}px past the row`);
}
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await waitMap();
// Stacked, the map sits BELOW the question, uncovered, so it is live from the start (2026-10-07).
ok((await page.evaluate(() => document.querySelector('.mapwrap').inert)) === false, 'on a phone the map is live from the start: it sits below the question, not under it');
await page.locator('#map .boro[aria-label^="Camden"]').click({ force: true });
await page.waitForSelector('#borough.is-open');
await page.waitForTimeout(700);
const cardTop = await page.locator('#borough').evaluate((e) => e.getBoundingClientRect().top);
ok(cardTop >= -1 && cardTop < 844, 'on a phone the card is brought into view', `top ${Math.round(cardTop)}px`);
// A real TAP, in a touch context: the tap focuses the area, its focus handler
// shows the tooltip, and nothing on a phone moves a pointer off it, so it stayed
// on the map until the next tap (audit M-15). An emulated mouse click cannot
// show this: the card's scroll fires a mouse-leave, and that check passed on the
// defect.
{
  const touch = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await touch.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  const tp = await touch.newPage();
  await tp.goto(BASE, { waitUntil: 'domcontentloaded' });
  await tp.waitForSelector('#map .boro', { timeout: 20000 });
  await tp.locator('#map .boro[aria-label^="Camden"]').tap({ force: true });
  await tp.waitForSelector('#borough.is-open');
  await tp.waitForTimeout(700);
  ok(await tp.locator('#tip').isHidden(), 'on a phone, a tapped council area takes its tooltip off the map (audit M-15)');
  // ...and the route explanations the tooltip held come with the card (the other half of M-15).
  const tapped = await tp.evaluate(readRouteRow);
  ok(Boolean(tapped) && tapped.items.length > 0 && tapped.titled, 'on a phone, the tapped area\'s card lists the routes across it, each named and explained', JSON.stringify(tapped)?.slice(0, 300));

  // A zoomed map moves without a drag (audit M-16, WCAG 2.5.7): a finger scrolls the
  // page, so after three zoom-ins 13 of London's 33 areas were off the box with no
  // way to reach them. Tabbing to one brings it in; tapping one centres it.
  for (let i = 0; i < 3; i++) { await tp.locator('#zoom-in').tap(); await tp.waitForTimeout(350); }
  const where = (name) => tp.evaluate((n) => {
    const box = document.getElementById('map').getBoundingClientRect();
    const r = document.querySelector(`#map .boro[aria-label^="${n}"]`).getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    return { inside: x >= box.left && x <= box.right && y >= box.top && y <= box.bottom, off: Math.hypot(x - (box.left + box.width / 2), y - (box.top + box.height / 2)) };
  }, name);
  const offBox = await tp.evaluate(() => {
    const box = document.getElementById('map').getBoundingClientRect();
    return [...document.querySelectorAll('#map .boro')].filter((p) => { const r = p.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; return x < box.left || x > box.right || y < box.top || y > box.bottom; }).map((p) => p.getAttribute('aria-label').split(':')[0]);
  });
  ok(offBox.length > 0, `zoomed in three times at 390 wide, areas are off the map box (${offBox.length})`, '');
  if (offBox.length) {
    await tp.locator(`#map .boro[aria-label^="${offBox[0]}"]`).focus();
    await tp.waitForTimeout(600);
    const tabbed = await where(offBox[0]);
    ok(tabbed.inside, `Tab to ${offBox[0]}, off the zoomed map, brings it into the box (audit M-16)`, JSON.stringify(tabbed));
  }
  const edge = await tp.evaluate(() => {
    const box = document.getElementById('map').getBoundingClientRect();
    const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
    const seen = [...document.querySelectorAll('#map .boro')].map((p) => { const r = p.getBoundingClientRect(); return { n: p.getAttribute('aria-label').split(':')[0], x: r.left + r.width / 2, y: r.top + r.height / 2 }; })
      .filter((b) => b.x > box.left + 20 && b.x < box.right - 20 && b.y > box.top + 20 && b.y < box.bottom - 20)
      .map((b) => ({ ...b, d: Math.hypot(b.x - cx, b.y - cy) })).sort((a, b) => b.d - a.d);
    return seen[0] ? { n: seen[0].n, d: seen[0].d } : null;
  });
  if (edge) {
    await tp.locator(`#map .boro[aria-label^="${edge.n}"]`).tap({ force: true });
    await tp.waitForTimeout(800);
    const tapped = await where(edge.n);
    ok(tapped.off < Math.max(30, edge.d / 3), `tapping ${edge.n} at the edge of the zoomed map centres it (audit M-16)`, `${Math.round(edge.d)}px from the middle -> ${Math.round(tapped.off)}px`);
  } else ok(false, 'tapping an area at the edge of the zoomed map centres it (audit M-16)', 'no area inside the box to tap');
  await touch.close();
}
const inside = await page.locator('#toggle-noise, #zoom-in, #zoom-out, #zoom-reset').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= 390; }));
ok(inside.every(Boolean), 'layer and zoom controls are inside a phone viewport');

// London's noise picture is the one box no data file describes; the holder is
// LONDON_AIRCRAFT_BBOX in index.html (audit M-13). Since 2026-10-06 the engine
// takes it, and DEFRA's colours, from js/street_report.mjs instead of typing a
// third copy; tests/test_street_report_mirrors.py holds the module to index.html.
{
  const engine = await readFile(join(ROOT, 'js', 'home-engine.mjs'), 'utf8');
  const fromModule = /import \{[^}]*\bLONDON_RASTER\b[^}]*\} from '\/js\/street_report\.mjs'/.test(engine) && /const LONDON_PNG = \{.*\bbbox: LONDON_RASTER\.bbox \};/.test(engine);
  const box = await page.evaluate(async () => (await import('/js/street_report.mjs')).LONDON_RASTER.bbox);
  const live = await readFile(join(ROOT, 'index.html'), 'utf8');
  const holder = live.match(/const LONDON_AIRCRAFT_BBOX = \{([^}]*)\}/)?.[1] || '';
  const want = ['minLon', 'maxLon', 'minLat', 'maxLat'].map((k) => Number(holder.match(new RegExp(`${k}:\\s*(-?[\\d.]+)`))?.[1]));
  const mine = ['minLon', 'maxLon', 'minLat', 'maxLat'].map((k) => box?.[k]);
  ok(fromModule && want.every(Number.isFinite) && mine.every((v, i) => v === want[i]), 'the front page places London\'s noise picture where the map does, from the one shared copy', `${mine} vs ${want}`);
}

// The search has a visible label, and its placeholder fits the box at 320 wide
// (audit I-6: the placeholder WAS the label, cut to "Postcode, ZIP o").
{
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await waitMap();
  const f = await page.evaluate(() => {
    const input = document.getElementById('pc');
    const label = document.querySelector('label[for="pc"]');
    const lr = label?.getBoundingClientRect();
    const cs = getComputedStyle(input);
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const room = input.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    return { label: label?.textContent.trim() || '', seen: !!lr && lr.width > 40 && lr.height >= 10, need: Math.ceil(ctx.measureText(input.placeholder).width), room: Math.floor(room) };
  });
  ok(f.seen && /postcode/i.test(f.label), 'the search box has a visible label (audit I-6)', JSON.stringify(f));
  ok(f.need <= f.room, 'its placeholder fits the box at 320 wide', `${f.need}px of text in ${f.room}px`);

  // WCAG 1.4.12 TEXT SPACING at 320 wide (audit M-10, 2026-11-27): the developers' nowrap pill set the width of the
  // "Beyond one street" band's grid track, so the band's rows and the developers' section ran to 348 px. Nothing may
  // pass the screen's right edge outside a box that scrolls or clips it; the spacing is WCAG's own four values.
  const spacing = await page.addStyleTag({ content: '*, *::before, *::after { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }' });
  await page.waitForTimeout(300);
  const spilled = await page.evaluate(() => {
    const W = document.documentElement.clientWidth;
    const held = (el) => { for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== 'visible') return true; return false; };
    const past = [...document.querySelectorAll('body *')].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && r.right > W + 0.5 && !held(el);
    });
    return past.filter((el) => !past.some((o) => o !== el && el.contains(o)))
      .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).trim().split(/\s+/).join('.')} "${el.textContent.trim().slice(0, 30)}" to ${Math.round(el.getBoundingClientRect().right)}px`);
  });
  await spacing.evaluate((s) => s.remove());
  ok(spilled.length === 0, 'with WCAG 1.4.12 text spacing at 320 wide, nothing runs past the screen edge (audit M-10)', `${spilled.length} past it: ${spilled.slice(0, 4).join('; ')}`);
}

// 14a. Tablets and landscape phones stack the panel above the map (audit I-4): the
// floating panel lay over the toggles and chips from 761px to about 1180px wide.
// One query decides it in the CSS and the engine, held to one string here.
{
  const engine = await readFile(join(ROOT, 'js', 'home-engine.mjs'), 'utf8');
  const html = await readFile(join(ROOT, 'home', 'index.html'), 'utf8');
  const q = engine.match(/const STACKED = '([^']+)'/)?.[1];
  ok(Boolean(q) && html.includes(`@media ${q} {`), 'the CSS and the engine stack the panel on one query', q || 'no STACKED');
}
for (const vp of [{ width: 1024, height: 768 }, { width: 768, height: 1024 }, { width: 844, height: 390 }]) {
  await page.setViewportSize(vp);
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await waitMap();
  const lay = await page.evaluate(() => {
    // Scrolled into view first: the question is whether anything COVERS the control, and
    // elementFromPoint answers nothing for a point below the fold (a 24px label once
    // moved the toggles 0-28px past it at 844x390, and the check went red on nothing).
    const hit = (id) => { const el = document.getElementById(id); el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (t === el || el.contains(t)); };
    const panel = document.querySelector('.panel').getBoundingClientRect();
    const map = document.querySelector('.mapwrap').getBoundingClientRect();
    return { toggles: hit('toggle-lines') && hit('toggle-noise'), overlap: Math.max(0, Math.min(panel.bottom, map.bottom) - Math.max(panel.top, map.top)) > 1 && Math.max(0, Math.min(panel.right, map.right) - Math.max(panel.left, map.left)) > 1 };
  });
  ok(lay.toggles && !lay.overlap, `${vp.width}x${vp.height}: the panel stacks clear of the map and the layer toggles answer`, JSON.stringify(lay));
}

// 15. The other pages at their live addresses: the reports page and its PDFs, the full map at /map/,
// and the trial's old address, which forwards.
await page.goto(`${BASE}reports/`, { waitUntil: 'domcontentloaded' });
const pdfs = await page.locator('a[href$=".pdf"]').evaluateAll((as) => as.map((a) => new URL(a.href).pathname));
for (const p of pdfs) if ((await page.request.get(`http://127.0.0.1:${PORT}${p}`)).status() === 200) fetched.add(p);
ok(pdfs.length >= 2 && pdfs.every((p) => fetched.has(p) && p.startsWith('/reports/')), 'the reports page links sample PDFs that exist, under /reports/', pdfs.join(' '));
{
  const map = await page.request.get(`${BASE}map/`);
  const mapHtml = await map.text();
  ok(map.status() === 200 && mapHtml.includes('id="app"') && mapHtml.includes('<link rel="canonical" href="https://underflight.app/map/" />'), '/map/ serves the full map, which names /map/ as its address');
  ok(mapHtml.includes('<script src="/js/api-base.js"></script>'), 'the map loads the API base by an absolute path (relative, it broke at /map/)');
  const old = await (await page.request.get(`${BASE}preview/`)).text();
  const oldReports = await (await page.request.get(`${BASE}preview/reports/`)).text();
  ok(/http-equiv="refresh" content="0; url=\/"/.test(old) && /http-equiv="refresh" content="0; url=\/reports\/"/.test(oldReports), 'the trial\'s old addresses forward to / and /reports/');
  const front = await (await page.request.get(BASE)).text();
  ok(!/noindex/.test(front) && front.includes('<link rel="canonical" href="https://underflight.app/" />') && !/class="mock"/.test(front), 'the front page is indexable, names / as its address and carries no preview badge');
}

// 16. EVERY PRICE LIVES ON /pricing (Bill, 2026-10-06: "one pricing page, in the top bar"). The reports
// page states no figure and links there; the front page links there and repeats nothing.
const reportsText = await page.locator('main').textContent();
ok(
  !/£\s?\d/.test(reportsText) &&
    (await page.locator('main a[href="/pricing#reports"]').count()) > 0 &&
    /not a conveyancing search/.test(reportsText) &&
    !/\+ ?VAT/.test(reportsText),
  'the reports page states no price, links to the pricing page, and says a report is not a conveyancing search',
  reportsText.match(/£\s?\d\S*/)?.[0] || ''
);
const footReports = await page.locator('footer a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await waitMap();
const frontText = await page.locator('body').textContent();
// The front page draws the UK AIP's routes and the FAA's (2026-10-07): it credits NATS, as LICENSING.md
// asks wherever UK routes are shown, and carries the FAA's "as is" disclaimer, as its CIFP terms ask.
{
  const credit = (await page.locator('footer .route-credit').textContent().catch(() => '')) || '';
  ok(/Aeronautical Information Publication \(NATS\)/.test(credit) && /"as is", without warranty/.test(credit) && /Not for navigation/.test(credit),
    `the front page credits the UK AIP (NATS) and carries the FAA's "as is" disclaimer for the routes it draws`, credit);
}
// THE COVERAGE FIGURE IS THE DATA'S (website audit M3, 2026-10-07: New York was missing from it).
// Each number is recounted from the file it describes: the open-data CSV's UK rows, New York's
// front-page rows, the Bay Area's places. A count written once is scheduled staleness.
{
  const csvLines = (await readFile(join(ROOT, 'open-data', 'sky-score-boroughs.csv'), 'utf8')).trim().split(/\r?\n/).slice(1);
  const csvRows = csvLines.length;
  // The regions too (2026-10-13): the card said "across England and Wales", which reads as the
  // whole of both countries; the one coverage sentence (12 Oct) names the city regions instead.
  const csvRegions = new Set(csvLines.map((l) => l.split(',')[0])).size;
  const nycRows = JSON.parse(await readFile(join(ROOT, 'data', 'us-nyc.json'), 'utf8')).rows.length;
  // The 50 INCORPORATED places (43 cities, 7 towns): the file also holds 28 census-designated
  // places, unincorporated, which are outlines on the map and never 'cities'.
  const bayPlaces = JSON.parse(await readFile(join(ROOT, 'data', 'us-bayarea-places.json'), 'utf8')).places.filter((x) => x.kind === 'city' || x.kind === 'town').length;
  // THE coverage sentence (CLAUDE.md), word for word, in the Questions band since front-page-v3 (2026-11-03).
  // "(facts only)" left it on 2026-11-07, when the site began to score the Bay Area (Bill's sentence).
  const want = `${csvRows} council areas in ${csvRegions} UK city regions, plus New York's ${nycRows} boroughs and ${bayPlaces} Bay Area cities.`;
  const fig = (await page.locator('#cover-figure').textContent()).trim();
  ok(fig === want, 'the coverage figure is recounted from the data: UK council areas and city regions, New York boroughs, Bay Area cities', `page "${fig}" vs data "${want}"`);
}
const frontLinks = await page.locator('main a, footer a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
ok(!/£35/.test(frontText) && frontLinks.includes('/pricing#reports'), 'the front page links to the report prices and does not repeat them');
ok(frontLinks.includes('/reports/street/'), 'the front page links to the free street report');
ok(['/pricing', '/area/', '/map/'].every((h) => frontLinks.includes(h) && footReports.includes(h)), 'pricing, the council areas and the full map are linked from both pages', `${frontLinks.join(' ')} | ${footReports.join(' ')}`);
// Their LIVE addresses: this server routes as the site does, so /pricing is pricing.html.
for (const p of ['/pricing', '/area/', '/map/']) ok((await page.request.get(`http://127.0.0.1:${PORT}${p}`)).status() === 200, `${p} is a page that exists`);

// 16b. /pricing: a ladder per buyer, and a price shown in two places reads one way. /api/ carries its own
// copy of the API ladder; each mirrored price carries one data-price key wherever it appears, read
// without its <small> qualifier, which may differ by page.
const pricesOn = () =>
  page.locator('[data-price]').evaluateAll((els) =>
    els.map((e) => {
      const c = e.cloneNode(true);
      c.querySelector('small')?.remove();
      return [e.dataset.price, c.textContent.replace(/\s+/g, ' ').trim()];
    })
  );
// No card is "the one to pick" (Bill, 2026-10-06): a homeowner who jumps to the report tiers
// saw the firms card outlined. Read from computed style: no card carries a ring or shadow, and within
// a section every card and every button looks the same. Since his pick B (2026-11-04) each audience's
// section has its own colour, so `looks` counts the looks in each section, and each must be one.
const cardLook = () =>
  page.locator('.tier').evaluateAll((cards) => ({
    cards: cards.length,
    ringed: cards.filter((c) => getComputedStyle(c).boxShadow !== 'none').map((c) => c.querySelector('h3')?.textContent.trim()),
    looks: Object.entries(Object.groupBy(cards, (c) => c.closest('section')?.id || '')).map(([id, inSection]) => [
      id,
      new Set(inSection.map((c) => {
        const s = getComputedStyle(c);
        const a = c.querySelector('a.go');
        return `${s.backgroundColor}|${s.borderTopColor}|${a ? `${getComputedStyle(a).backgroundColor}|${getComputedStyle(a).color}|${a.className}` : ''}`;
      })).size,
    ]),
    buttons: [...new Set(cards.flatMap((c) => [...c.querySelectorAll('a.go')].map((a) => `${getComputedStyle(a).backgroundColor}|${a.className}`)))],
  }));
// /api/ states NO prices since the website audit of 2026-10-06 (I2): its own copy of the API
// ladder had already drifted from /pricing ("a support contract" there, "bulk scoring" here).
// It links to the platform ladder instead, so a price creeping back onto /api/ fails here.
await page.goto(`http://127.0.0.1:${PORT}/api/`, { waitUntil: 'domcontentloaded' });
const apiPage = await page.evaluate(() => ({
  pounds: document.querySelector('main')?.textContent.match(/£\s?\d[\d,]*/g) || [],
  cards: document.querySelectorAll('.tier').length,
  link: Boolean(document.querySelector('main a[href="/pricing#platforms"]')),
}));
ok(
  apiPage.pounds.length === 0 && apiPage.cards === 0 && apiPage.link,
  '/api/ states no price and links to the platform prices on /pricing, the one holder',
  JSON.stringify(apiPage)
);
await page.goto(`http://127.0.0.1:${PORT}/pricing`, { waitUntil: 'domcontentloaded' });
const pricingPrices = await pricesOn();
const pricingCards = await cardLook();
ok(
  pricingCards.cards >= 4 && pricingCards.ringed.length === 0 && pricingCards.looks.length === 3 && pricingCards.looks.every(([, n]) => n === 1),
  'no pricing card is highlighted on /pricing: within each audience, every card and button looks the same',
  JSON.stringify(pricingCards)
);
const priceText = {};
const clashes = [];
for (const [key, text] of pricingPrices) {
  if (key in priceText && priceText[key] !== text) clashes.push(`${key}: "${priceText[key]}" vs "${text}"`);
  priceText[key] ??= text;
}
const pricingKeys = pricingPrices.map(([k]) => k);
ok(
  clashes.length === 0 &&
    pricingKeys.filter((k) => k === 'pilot').length === 2 &&
    ['council-area-study', 'council-licence', 'api-free', 'api-professional', 'api-enterprise'].every((k) => pricingKeys.includes(k)),
  'a price shown twice on /pricing reads the same both times (the pilot on the council and platform ladders)',
  clashes.join('; ') || JSON.stringify(pricingPrices)
);
// The report tiers, read card by card so a price moved under the wrong heading fails. The SET of
// headings, never a count: a count in an assertion is scheduled staleness.
const tiers = await page.locator('#reports .tier').evaluateAll((cards) =>
  cards.map((c) => [c.querySelector('h3')?.textContent.trim(), c.querySelector('.price')?.textContent.replace(/\s+/g, ' ').trim()])
);
const tierOf = Object.fromEntries(tiers);
ok(
  tiers.map(([h]) => h).sort().join('|') === ['Firms', "Residents' groups", 'Your own home'].join('|') &&
    tierOf['Your own home'] === 'Free' &&
    tierOf["Residents' groups"] === 'Free' &&
    tierOf.Firms === '£35 a report',
  "the pricing page prices a report: free for your own home and for residents' groups, £35 for firms",
  JSON.stringify(tiers)
);
const homeTier = await page.locator('#reports .tier').first().locator('a').getAttribute('href');
ok(homeTier === '/reports/street/', 'the free tier for your own home leads straight to making the report', homeTier);
const councilCards = await page.locator('#councils .tier h3').allTextContents();
const pricingText = await page.locator('main').textContent();
ok(
  ['Area study', '90-day pilot', 'Annual licence'].every((h) => councilCards.includes(h)) &&
    /not a conveyancing search/.test(pricingText) &&
    !/\+ ?VAT/.test(pricingText),
  'the pricing page gives councils a study, a pilot and a licence, and adds no VAT anywhere',
  councilCards.join(' | ')
);

// 16c. THE TOP BAR (Bill, 2026-10-06: an orange block and a grey box "confusing"). On every page that
// carries it: Pricing is in it; Full map is an OUTLINED button, never a filled block; the page you are
// on is an underline, never a filled box, and only that page is marked. Read from computed style, so a
// rule that stops applying fails here even with the markup unchanged.
// /score-demo/status.html probes the live API on load. This run already aborts every request
// off 127.0.0.1, but the demo-key guard (tests/test_demo_key_spenders.py) asks every gate that
// loads it to answer those calls through the shared stub, and to prove the stub fired.
const statusStub = await stubLiveApi(page);
const BAR_PAGES = [
  ['/', null],
  ['/reports/', '/reports/'],
  ['/pricing', '/pricing'],
  ['/api/', '/api/'],
  ['/open-data/', null],
  ['/how-it-works/', '/how-it-works/'],
  ['/about/', '/about/'],
  ['/area/london/camden/', null],
  // The six that had none until 2026-10-07 (website audit M1). Three are dark pages, so the bar
  // takes the page's colours; the rules checked are the same.
  ['/privacy', null],
  ['/terms', null],
  ['/changes', null],
  ['/talks/', null],
  ['/score-demo/api-docs.html', null],
  ['/score-demo/status.html', null],
];
for (const [path, here] of BAR_PAGES) {
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: 'domcontentloaded' });
  await page.mouse.move(0, 0); // no link hovered
  const bar = await page.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="Site"]');
    if (!nav) return null;
    const cs = (el) => getComputedStyle(el);
    const cta = nav.querySelector('a.nav-cta');
    const current = [...nav.querySelectorAll('a[aria-current]')];
    return {
      hrefs: [...nav.querySelectorAll('a')].map((a) => a.getAttribute('href')),
      ctaFill: cta && cs(cta).backgroundColor,
      ctaRing: cta && cs(cta).boxShadow,
      current: current.map((a) => a.getAttribute('href')),
      filled: current.filter((a) => cs(a).backgroundColor !== 'rgba(0, 0, 0, 0)').length,
      underlined: current.every((a) => cs(a).textDecorationLine.includes('underline')),
    };
  });
  ok(
    bar &&
      bar.hrefs.includes('/pricing') &&
      bar.ctaFill === 'rgba(0, 0, 0, 0)' &&
      /inset/.test(bar.ctaRing) &&
      JSON.stringify(bar.current) === JSON.stringify(here ? [here] : []) &&
      bar.filled === 0 &&
      bar.underlined,
    `${path}: the bar lists Pricing, Full map is outlined, and ${here ? 'this page is underlined, not filled' : 'no page is marked'}`,
    JSON.stringify(bar)
  );
  // Hover (Bill, 2026-10-06: "underline the header links instead of highlighting them a colour"):
  // an underline and no fill, on an ordinary link and on Full map alike.
  const hoverLook = async (sel) => {
    const link = page.locator(sel).first();
    await link.hover();
    return link.evaluate((a) => ({ fill: getComputedStyle(a).backgroundColor, line: getComputedStyle(a).textDecorationLine }));
  };
  const hovered = {
    // Not the brand: the generated pages put "Underflight" INSIDE the site nav (the hand-written
    // ones beside it), and the brand is not a menu item (first run read it as a missed underline).
    plain: await hoverLook('nav[aria-label="Site"] a:not(.nav-cta):not([aria-current]):not(.site-brand)'),
    cta: await hoverLook('nav[aria-label="Site"] a.nav-cta'),
  };
  await page.mouse.move(0, 0);
  ok(
    Object.values(hovered).every((h) => h.fill === 'rgba(0, 0, 0, 0)' && h.line.includes('underline')),
    `${path}: hovering a header link underlines it, with no colour fill`,
    JSON.stringify(hovered)
  );
}
// 16d. THE PHONE MENU (2026-10-23: with How it works and About the six links stopped fitting beside the name,
// and the bar wrapped into three rows with the name stranded in the middle one; nothing overflowed, so the
// responsive audit passed it). Below 680 px the links fold behind a Menu button, a popover so it needs no
// script: the name and Menu share one row, Menu shows every link, and Close and Escape fold them again. At a
// desktop width there is no Menu button and the links sit in one row with the name. Measured, not flagged.
const was = page.viewportSize();
const bareBars = [];
// Every bar the patch reached: 16c's pages, plus the street report and the 404 page, which carry the same bar.
for (const [path] of [...BAR_PAGES, ['/reports/street/'], ['/404.html']]) {
  for (const width of [390, 1366]) {
    await page.setViewportSize({ width, height: 820 });
    await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: 'domcontentloaded' });
    const look = () => page.evaluate(() => {
      const shown = (el) => Boolean(el) && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
      const mid = (el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; };
      const brand = document.querySelector('.brand, .site-brand');
      const btn = document.querySelector('.menu-btn');
      const links = [...document.querySelectorAll('#site-nav a')];
      const seen = links.filter(shown);
      return {
        menu: shown(btn),
        menuBesideName: shown(btn) && Math.abs(mid(btn) - mid(brand)) < 6,
        links: links.length,
        shown: seen.length,
        rows: new Set(seen.map((a) => Math.round(mid(a)))).size,
        linksBesideName: seen.length > 0 && Math.abs(mid(seen[0]) - mid(brand)) < 8,
      };
    });
    const closed = await look();
    if (width < 680) {
      // A click that cannot happen (no Menu to press) is a failed check below, never a timeout that ends the run.
      const tap = (sel) => page.locator(sel).click({ timeout: 3000 }).then(() => true, () => false);
      const opened = await tap('.menu-btn');
      const open = await look();
      const closedByButton = await tap('#site-nav .menu-close');
      const shut = await look();
      await tap('.menu-btn');
      await page.keyboard.press('Escape');
      const escaped = await look();
      ok(opened && closedByButton && closed.menu && closed.menuBesideName && closed.shown === 0 && open.links >= 6 && open.shown === open.links && shut.shown === 0 && escaped.shown === 0,
        `${path}: on a phone the name and Menu share one row, Menu shows all ${open.links} links, and Close and Escape fold them`,
        JSON.stringify({ closed, open, shut, escaped }));
    } else {
      ok(!closed.menu && closed.links >= 6 && closed.shown === closed.links && closed.rows === 1 && closed.linksBesideName,
        `${path}: at a desktop width there is no Menu button, and every link sits in one row with the name`, JSON.stringify(closed));
    }
    // THE BAR'S CLICKS ARE COUNTED (2026-10-23, Bill: order the bar by them around 20 Nov), by js/count.mjs on
    // every page that loads it: `nav-pricing` from the row, `nav-menu` for opening the phone menu, and
    // `nav-pricing-menu` from it. The calls are caught at window.goatcounter.count and the link is not followed.
    // Pages that load no analytics (privacy and terms allow no script) are named here, not passed by silence.
    const counts = await page.evaluate(() => Boolean(document.querySelector('script[src="/js/count.mjs"]')));
    if (!counts) {
      if (width < 680) bareBars.push(path);
      continue;
    }
    await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof window.goatcounter?.count === 'function', null, { timeout: 10000 }).catch(() => {});
    await page.evaluate(() => {
      window.__gc = [];
      window.goatcounter.count = (v) => window.__gc.push(v.path);
      document.addEventListener('click', (e) => { if (e.target.closest?.('#site-nav a')) e.preventDefault(); }, true);
    });
    if (width < 680) {
      await page.locator('.menu-btn').click({ timeout: 3000 }).catch(() => {});
      await page.locator('#site-nav a[href="/pricing"]').click({ timeout: 3000 }).catch(() => {});
    } else {
      await page.locator('#site-nav a[href="/pricing"]').click({ timeout: 3000 }).catch(() => {});
    }
    const sent = await page.evaluate(() => window.__gc.slice());
    const want = width < 680 ? ['event/nav-menu', 'event/nav-pricing-menu'] : ['event/nav-pricing'];
    ok(JSON.stringify(sent) === JSON.stringify(want), `${path}: at ${width} wide the bar's clicks are counted as ${want.join(' then ')}`, JSON.stringify(sent));
  }
}
ok(JSON.stringify(bareBars.sort()) === JSON.stringify(['/404.html', '/privacy', '/score-demo/status.html', '/talks/', '/terms']),
  'the bars that count no clicks are the five pages that load no analytics, and only those', JSON.stringify(bareBars));
await page.setViewportSize(was);
ok(statusStub.count > 0, 'the status page\'s API probes were answered by the stub, never the live API', `${statusStub.count} stubbed: ${statusStub.paths.slice(0, 3).join(', ')}`);
// /score-demo/ SAYS WHAT CHANGED (audit I-20, 2026-11-12, WCAG 4.1.3): an example run is announced in one line by a status
// region (the stub answers /v1/score, so no demo quota), and "Try an example" names the examples' group, not a label of
// nothing. The card itself is no live region: a screen reader would read the raw JSON.
{
  await page.goto(`http://127.0.0.1:${PORT}/score-demo/index.html`, { waitUntil: 'load' });
  const group = await page.evaluate(() => {
    const g = document.querySelector('.examples');
    const name = g && document.getElementById(g.getAttribute('aria-labelledby') || '')?.textContent.trim();
    const lonely = [...document.querySelectorAll('label')].filter((l) => !l.control).map((l) => l.textContent.trim());
    return { role: g?.getAttribute('role'), name, lonely };
  });
  const statusNow = () => page.evaluate(() => {
    const s = document.getElementById('result-status');
    return { text: s?.textContent || '', role: s?.getAttribute('role'), live: document.getElementById('result')?.getAttribute('aria-live'),
      error: document.querySelector('#result .error')?.textContent || '' };
  });
  // 1. The shared stub's answer is shaped for status.html (no `context`), so the page shows an error: the line says it.
  await page.locator('.examples button').first().click();
  await page.waitForFunction(() => (document.getElementById('result-status')?.textContent || '').length > 0
    && !/^Getting/.test(document.getElementById('result-status').textContent), null, { timeout: 10000 }).catch(() => {});
  const failed = await statusNow();
  // 2. A whole response, answered here for one request (still no live call, no quota), then back to the shared stub.
  const WHOLE = { score: 6.2, persona: 'balanced', location: { borough: 'Hackney', postcode: 'N1 7SX' },
    components: { quiet: 7.1, afford: 4.2, growth: 5.0, live: 6.8, env: 5.5 }, weights: { quiet: 0.3, afford: 0.2, growth: 0.1, live: 0.25, env: 0.15 },
    context: { avgPriceGbp: 650000, priceTrendPct: 1.2, noiseImpactBand: 'low' }, methodologyVersion: '5.7', apiVersion: '1', methodologyUrl: 'https://underflight.app/how-it-works/' };
  const whole = (url) => new URL(url).pathname.includes('/v1/score');
  await page.route(whole, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(WHOLE) }));
  await page.locator('.examples button').first().click();
  await page.waitForFunction(() => /out of 10/.test(document.getElementById('result-status')?.textContent || ''), null, { timeout: 10000 }).catch(() => {});
  const scored = await statusNow();
  await page.unroute(whole);
  ok(group.role === 'group' && group.name === 'Try an example' && group.lonely.length === 0 && scored.role === 'status' && scored.live === null
      && failed.error && failed.text === failed.error && scored.text === 'Hackney scores 6.2 out of 10 for the Balanced persona.',
    '/score-demo/ announces an error and a score in one line each, and "Try an example" names its group', JSON.stringify({ group, failed, scored }));
}

// 16e. THE EMAIL BUTTONS ARE COUNTED (2026-10-23, Bill: count them before deciding on a "book a demo" page), by
// js/count.mjs as `email-<page>-<what>`, the what from an ALLOW-LIST of our own subjects, so the full map's
// "Correction: <postcode>" can never send a visitor's postcode. Every email link on the two pages a buyer writes
// from is clicked with its navigation stopped, and the names are caught at goatcounter.count, in page order: a
// subject the list does not know arrives as `other` and fails here. /pricing's seven `data-event` buttons keep
// their own names, sent ONCE (the first run of this check sent both names for each, and showed they were counted).
const EMAIL_WANT = {
  '/pricing': ['email-pricing-area-summary', 'pricing-firm-reports-cta', 'email-pricing-support',
    'pricing-council-study-cta', 'pricing-council-pilot-cta', 'pricing-council-licence-cta', 'pricing-pilot-cta',
    'pricing-professional-cta', 'pricing-enterprise-cta'],
  '/api/': ['email-api-api-integration'],
};
for (const [path, want] of Object.entries(EMAIL_WANT)) {
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.goatcounter?.count === 'function', null, { timeout: 10000 }).catch(() => {});
  const sent = await page.evaluate(() => {
    window.__gc = [];
    window.goatcounter.count = (v) => window.__gc.push(v.path.replace(/^event\//, ''));
    document.addEventListener('click', (e) => { if (e.target.closest?.('a[href^="mailto:"]')) e.preventDefault(); }, true);
    for (const a of document.querySelectorAll('a[href^="mailto:"]')) a.click();
    return window.__gc.slice();
  });
  ok(JSON.stringify(sent) === JSON.stringify(want), `${path}: every email button is counted by its own name, in page order`, JSON.stringify(sent));
}
const correctionName = await page.evaluate(async () =>
  (await import('/js/count.mjs')).emailName('mailto:support@skyscore.co.uk?subject=Correction%3A%20SW11%201AA'));
ok(correctionName === 'correction', "the map's correction email counts as `correction`, never with the postcode it names", correctionName);

// 16f. THE ABOUT PAGE'S FILM AND PROTOTYPE ARE COUNTED (2026-10-24, Bill: learn whether anyone watches), by
// js/count.mjs as `about-film` / `about-prototype`, from an allow-list of exact destinations. Every link in the
// page's main is clicked with its navigation stopped and the names caught at goatcounter.count, in page order: the
// two watched links must count, the support email keeps its own name, and NO other link may count anything.
await page.goto(`http://127.0.0.1:${PORT}/about/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => typeof window.goatcounter?.count === 'function', null, { timeout: 10000 }).catch(() => {});
const aboutSent = await page.evaluate(() => {
  window.__gc = [];
  window.goatcounter.count = (v) => window.__gc.push(v.path.replace(/^event\//, ''));
  document.addEventListener('click', (e) => { if (e.target.closest?.('a[href]')) e.preventDefault(); }, true);
  for (const a of document.querySelectorAll('main a[href]')) a.click();
  return window.__gc.slice();
});
// The company's LinkedIn page (2026-11-03) counts as about-linkedin; Bill's own profile beside it counts nothing.
ok(JSON.stringify(aboutSent) === JSON.stringify(['about-film', 'about-prototype', 'email-about-support', 'about-linkedin']),
  '/about/: the film, the prototype and the company LinkedIn page are counted, the support email keeps its name, and no other link counts',
  JSON.stringify(aboutSent));

// 16g. BOOK A DEMO (Bill, 2026-10-29: in the bar of /pricing and /api/ only, FILLED and LAST; a line on each page,
// and one beside the live demo's response). Every copy of the link is count.mjs's DEMO_BOOKING_URL
// (tests/test_demo_booking_link.py); here, the DOM. The bar's button is the last link and its one filled item; hover
// underlines it and leaves the fill; no other bar carries it; the seven links stay in one row beside the name from
// the Menu's 680 px line up (681 and 760 wide sit either side of the tighter padding that made them fit: they had
// dropped onto a row of their own up to ~750 px); the page line shows on a phone, whose bar is behind Menu; and every
// booking link counts ONCE, as book-demo-<page>-<bar|bar-menu|page>, with no nav-* beside it.
await page.setViewportSize({ width: 1366, height: 820 });
await page.goto(`http://127.0.0.1:${PORT}/pricing`, { waitUntil: 'domcontentloaded' });
const BOOK = await page.evaluate(async () => (await import('/js/count.mjs')).DEMO_BOOKING_URL);
const barsWithBooking = [];
for (const [path] of [...BAR_PAGES, ['/reports/street/'], ['/404.html']]) {
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: 'domcontentloaded' });
  const has = await page.evaluate((url) => Boolean(document.querySelector(`#site-nav a.nav-book, #site-nav a[href="${url}"]`)), BOOK);
  if (has) barsWithBooking.push(path);
}
ok(JSON.stringify(barsWithBooking.sort()) === JSON.stringify(['/api/', '/pricing']),
  'Book a demo is in the bar of /pricing and /api/ and no other page', JSON.stringify(barsWithBooking));
// A booking page with a one-part path (calendly.com/<slug>) read as a bar slug before navSlug checked the host.
// Read on /pricing: the loop above ends on the 404 page, whose policy allows no script, so an import() there fails.
await page.goto(`http://127.0.0.1:${PORT}/pricing`, { waitUntil: 'domcontentloaded' });
const offSite = await page.evaluate(async () => {
  const { navSlug } = await import('/js/count.mjs');
  return [navSlug('https://calendly.com/bilal-khizar'), navSlug('https://calendly.com/pricing'), navSlug('/pricing'), navSlug('https://underflight.app/api/'),
    navSlug('https://www.underflight.app/about/'), navSlug('https://d1oe4ftwutjpf.cloudfront.net/how-it-works/'), navSlug('https://underflight.app.evil.example/api/')];
});
// Every host that serves the site counts as this site (www answers 200; 2026-10-30 review), and a look-alike does not.
ok(JSON.stringify(offSite) === JSON.stringify(['', '', 'pricing', 'api', 'about', 'how-it-works', '']),
  'the bar counts only links on this site, on any host that serves it: an off-site link is never named nav-<its path>', JSON.stringify(offSite));
const BOOK_WANT = {
  '/pricing': ['book-demo-pricing-bar', 'book-demo-pricing-page'],
  '/api/': ['book-demo-api-bar', 'book-demo-api-page'],
  '/score-demo/index.html': ['book-demo-score-demo-page'],
  // The front page: the foot of Beyond one street, then the "Can I use it for my business?" answer, each named by its
  // data-book-place (front-page-v3, Bill's mock v8, 2026-11-03; the business card's button, `card`, from 2026-11-02 until
  // then). `band` was the page's closing band until 2026-11-25 (Bill's pick A), when it became that band's foot.
  '/': ['book-demo-home-band', 'book-demo-home-faq'],
};
for (const [path, want] of Object.entries(BOOK_WANT)) {
  const inBar = want.some((w) => w.endsWith('-bar'));
  await page.setViewportSize({ width: 1366, height: 820 });
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: 'domcontentloaded' });
  if (inBar) {
    await page.mouse.move(0, 0);
    const look = await page.evaluate((url) => {
      const links = [...document.querySelectorAll('#site-nav a')];
      const last = links[links.length - 1];
      const cs = (el) => getComputedStyle(el);
      return {
        lastIsBook: Boolean(last) && last.classList.contains('nav-book') && last.getAttribute('href') === url,
        text: last?.textContent.trim(),
        fill: last && cs(last).backgroundColor,
        ink: last && cs(last).color,
        line: last && cs(last).textDecorationLine,
        otherFills: links.slice(0, -1).filter((a) => cs(a).backgroundColor !== 'rgba(0, 0, 0, 0)').length,
      };
    }, BOOK);
    const book = page.locator('#site-nav a.nav-book');
    await book.hover();
    const hovered = await book.evaluate((a) => ({ fill: getComputedStyle(a).backgroundColor, line: getComputedStyle(a).textDecorationLine }));
    await page.mouse.move(0, 0);
    ok(look.lastIsBook && look.text === 'Book a demo' && look.fill === 'rgb(20, 20, 20)' && look.ink === 'rgb(255, 255, 255)' &&
        !look.line.includes('underline') && look.otherFills === 0 && hovered.fill === look.fill && hovered.line.includes('underline'),
      `${path}: Book a demo is the bar's last link and its one filled item, and hovering underlines it without changing the fill`,
      JSON.stringify({ look, hovered }));
    const rows = [];
    for (const width of [681, 760]) {
      await page.setViewportSize({ width, height: 820 });
      await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      rows.push(await page.evaluate((w) => {
        const mid = (el) => { const r = el.getBoundingClientRect(); return Math.round(r.top + r.height / 2); };
        const seen = [...document.querySelectorAll('#site-nav a')].filter((a) => a.getClientRects().length > 0);
        const brand = document.querySelector('.brand');
        return { width: w, shown: seen.length, rows: new Set(seen.map(mid)).size, besideName: seen.length > 0 && Math.abs(mid(seen[0]) - mid(brand)) < 8 };
      }, width));
    }
    ok(rows.every((r) => r.shown === 7 && r.rows === 1 && r.besideName),
      `${path}: just above the Menu's line, the seven links sit in one row beside the name`, JSON.stringify(rows));
  }
  // Counted: every booking link clicked in page order with its navigation stopped, the names caught at goatcounter.count.
  await page.setViewportSize({ width: 1366, height: 820 });
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.goatcounter?.count === 'function', null, { timeout: 10000 }).catch(() => {});
  const sent = await page.evaluate((url) => {
    window.__gc = [];
    window.goatcounter.count = (v) => window.__gc.push(v.path.replace(/^event\//, ''));
    document.addEventListener('click', (e) => { if (e.target.closest?.('a[href]')) e.preventDefault(); }, true);
    for (const a of document.querySelectorAll(`a[href="${url}"]`)) a.click();
    return window.__gc.slice();
  }, BOOK);
  ok(JSON.stringify(sent) === JSON.stringify(want), `${path}: every Book a demo link counts once, by where it sits`, JSON.stringify(sent));
  // A phone: the page's own line is on screen without opening anything, and the bar's button, picked from the
  // menu, counts as bar-menu after the menu's own nav-menu.
  await page.setViewportSize({ width: 390, height: 820 });
  await page.goto(`http://127.0.0.1:${PORT}${path}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.goatcounter?.count === 'function', null, { timeout: 10000 }).catch(() => {});
  // A page line on show, not the first one in the page: the front page's first (`faq`, front-page-v3) sits in a closed
  // question until it is opened, and its closing band is on show.
  const pageLine = await page.evaluate((url) => [...document.querySelectorAll(`a[href="${url}"]`)]
    .some((a) => !a.closest('#site-nav') && a.getClientRects().length > 0 && getComputedStyle(a).visibility !== 'hidden'), BOOK);
  let menuSent = [];
  if (inBar) {
    await page.evaluate(() => {
      window.__gc = [];
      window.goatcounter.count = (v) => window.__gc.push(v.path.replace(/^event\//, ''));
      document.addEventListener('click', (e) => { if (e.target.closest?.('#site-nav a')) e.preventDefault(); }, true);
    });
    await page.locator('.menu-btn').click({ timeout: 3000 }).catch(() => {});
    await page.locator('#site-nav a.nav-book').click({ timeout: 3000 }).catch(() => {});
    menuSent = await page.evaluate(() => window.__gc.slice());
  }
  const menuWant = inBar ? ['nav-menu', want[0].replace(/-bar$/, '-bar-menu')] : [];
  ok(pageLine && JSON.stringify(menuSent) === JSON.stringify(menuWant),
    `${path}: on a phone the page's Book a demo line is on screen${inBar ? ', and the menu\'s counts as bar-menu' : ''}`,
    JSON.stringify({ pageLine, menuSent }));
}
await page.setViewportSize(was);
// Back to the front page: section 17's first check ("the Streets button is hidden") would pass
// vacuously on a page that has no such button.
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await waitMap();

// 17. The OS street-map trial. No key is in the source: nothing is asked of api.os.uk until a device is given
// one, the key leaves the address bar, and each tile sits where web-mercator says it should - checked against
// the pin of a known postcode, because a tile grid that is off by one still looks like a map.
ok(osTiles.length === 0, 'nothing was requested from api.os.uk in the whole run without a key', osTiles.slice(0, 2).join(' '));
ok(await page.locator('#toggle-streets').isHidden(), 'the Streets button is hidden without a key');
await page.setViewportSize({ width: 1366, height: 820 });
// A key in the QUERY is dropped unread: a query reaches the server and the service
// worker's page cache, a fragment reaches neither (audit M-1).
await page.goto(`${BASE}?oskey=PLANTED12345`, { waitUntil: 'domcontentloaded' });
await waitMap();
ok((await page.evaluate(() => localStorage.getItem('osMapsKey'))) === null && !(await page.evaluate(() => location.href)).includes('oskey'), 'a ?oskey= in the query is dropped, not stored (audit M-1)');
// Arrive fresh, as someone opening the link does: from /preview/ itself a
// fragment-only change is a same-page jump, and the page never re-reads it.
await page.goto('about:blank');
await page.goto(`${BASE}#oskey=TESTKEY1234`, { waitUntil: 'domcontentloaded' });
await waitMap();
ok(!(await page.evaluate(() => location.href)).includes('oskey'), 'the key leaves the address bar');
await page.fill('#pc', 'TW9 3PZ');
await page.press('#pc', 'Enter');
await page.waitForSelector('#map .pin', { timeout: 10000 });
const tiles = await page.locator('#map .streets image').evaluateAll((els) => els.map((e) => ({ href: e.getAttribute('href'), x: +e.getAttribute('x'), y: +e.getAttribute('y'), w: +e.getAttribute('width') })));
const parsed = tiles.map((t) => ({ ...t, m: /^https:\/\/api\.os\.uk\/maps\/raster\/v1\/zxy\/Light_3857\/(\d+)\/(\d+)\/(\d+)\.png\?key=TESTKEY1234$/.exec(t.href) }));
ok(tiles.length >= 6 && parsed.every((t) => t.m), 'with a key the map draws OS tiles from the documented address', `${tiles.length} tiles; ${tiles[0]?.href}`);
ok(parsed.every((t) => t.m && +t.m[1] >= 7 && +t.m[1] <= 16), 'every tile is in the free OpenData zoom band (7 to 16)', parsed[0]?.m?.[1]);
ok(await page.locator('#map').evaluate((s) => s.classList.contains('has-streets')) && /Crown copyright/.test(await page.locator('#os-credit').textContent()) && (await page.locator('#os-credit').isVisible()), 'the OS credit shows while the streets do');
if (parsed.length && parsed.every((t) => t.m)) {
  const z = +parsed[0].m[1], n = 2 ** z, { latitude: lat, longitude: lon } = GEO.TW93PZ;
  const fx = ((lon + 180) / 360) * n;
  const rad = (lat * Math.PI) / 180;
  const fy = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n;
  const home = parsed.find((t) => +t.m[2] === Math.floor(fx) && +t.m[3] === Math.floor(fy));
  const pin = await page.locator('#map .pin').evaluate((c) => [+c.getAttribute('cx'), +c.getAttribute('cy')]);
  const ts = home ? home.w - 0.5 : 0;
  const want = home ? [home.x + (fx - Math.floor(fx)) * ts, home.y + (fy - Math.floor(fy)) * ts] : [NaN, NaN];
  ok(Boolean(home) && Math.abs(pin[0] - want[0]) < 1 && Math.abs(pin[1] - want[1]) < 1, 'the pin sits where its own tile says the postcode is (the grid is georeferenced)', `pin ${pin.map((v) => v.toFixed(1))}, tile says ${want.map((v) => v.toFixed(1))}`);
}
await page.locator('#toggle-streets').click();
ok((await page.locator('#map .streets image').count()) === 0 && (await page.locator('#os-credit').isHidden()) && (await page.locator('#toggle-streets').getAttribute('aria-pressed')) === 'false', 'the Streets button takes the tiles and the credit away');
await page.locator('#toggle-streets').click();
await page.waitForTimeout(500); // let London's tiles finish asking before counting what the Bay Area asks for
const beforeBay = osTiles.length;
await pickCity(page, 'bayarea');
await page.waitForFunction(() => document.querySelector('#chips button[data-city="bayarea"]')?.getAttribute('aria-pressed') === 'true' && document.querySelectorAll('#map .boro').length > 20, null, { timeout: 15000 });
await page.waitForTimeout(300);
ok((await page.locator('#toggle-streets').isDisabled()) && (await page.locator('#map .streets image').count()) === 0 && osTiles.length === beforeBay, 'the Bay Area asks Ordnance Survey for nothing: it maps Great Britain only', `${osTiles.length - beforeBay} requests`);
await page.goto('about:blank');
await page.goto(`${BASE}#oskey=off`, { waitUntil: 'domcontentloaded' });
await waitMap();
ok((await page.locator('#toggle-streets').isHidden()) && (await page.locator('#map .streets image').count()) === 0, '#oskey=off forgets the key');

// 18. THE FREE STREET REPORT (2026-10-06), made in the browser from js/street_report.mjs, the module the
// sample PDFs are printed from. Same stubs as the front page: measured (TW9), estimated (NW1) and outside (EX1).
const sheetDoc = () => page.frameLocator('#sheet');
const makeReport = async (pc) => {
  await page.goto(`${BASE}reports/street/`, { waitUntil: 'domcontentloaded' });
  await page.fill('#pc', pc);
  await page.press('#pc', 'Enter');
  await page.waitForFunction(() => /ready below|outside the city|not a postcode|does not look|answered|reached/.test(document.getElementById('status').textContent), null, { timeout: 20000 });
  return page.locator('#status').textContent();
};
{
  const said = await makeReport('TW9 3PZ');
  // Read the report only once the page says it is ready: otherwise a failure is a
  // 30-second wait for a heading, with no word of what the page said instead.
  const ready = /ready below/.test(said);
  const h1 = ready ? await sheetDoc().locator('h1').textContent({ timeout: 5000 }) : `(no report: ${said})`;
  const tiles = ready ? await sheetDoc().locator('.key .n').allTextContents() : [];
  // One decimal, as the API sends it and the verdict reads it (audit 2026-11-19 I-4: "45 dB ... over 45" for 45.2).
  ok(/ready below/.test(said) && h1 === 'Aircraft noise at TW9 3PZ' && tiles[0] === '56.0 dB' && tiles[1] === '3.9/10', 'a measured postcode makes a report with DEFRA\'s level and the Quiet Skies score from the endpoint', `${said} | ${h1} | ${tiles.join(' ')}`);
  // ON SCREEN ONLY (Bill, 2026-10-06): the PDF is the paid report for firms. No print
  // button, and printing - the browser's route to "Save as PDF" - prints the firms note
  // instead, from the page AND from inside the report's frame.
  ok((await page.locator('#print').count()) === 0 && (await page.locator('#result.is-open').isVisible()), 'the free report is on screen, with no print or Save as PDF button');
  await page.emulateMedia({ media: 'print' });
  const printed = {
    report: await page.locator('#result').isVisible(),
    note: await page.locator('.print-note').isVisible(),
    // Read INSIDE the frame: hiding the page's #result hides the frame too, so a
    // visibility check would pass with the frame's own rule gone (tried 2026-10-06).
    // The frame's rule is what covers printing the frame alone ("Print Frame").
    // The frame's OWN rule, read on the body child that holds the heading (2026-11-12): since the three-page build the h1
    // sits inside a page section, which the rule hides, so the h1 keeps `display: block`. Whether it is DRAWN cannot be the
    // test: the page's rule hides the whole frame, so "not drawn" held with the frame's rule removed (tried 2026-11-12).
    frameHeading: await page.evaluate(() => {
      const d = document.getElementById('sheet').contentDocument;
      const h1 = d?.querySelector('h1');
      const top = h1 && [...d.body.children].find((el) => el.contains(h1));
      return !h1 || !top || d.defaultView.getComputedStyle(top).display !== 'none';
    }),
  };
  await page.emulateMedia({ media: 'screen' });
  ok(!printed.report && printed.note && !printed.frameHeading, 'printing the page or the report frame gives the firms note, not the report', JSON.stringify(printed));
  const foot = ready ? await sheetDoc().locator('footer').textContent() : '';
  ok(/Free copy for personal use, not for use with clients/.test(foot), 'the free copy says on its face that it is for personal use, not for clients', foot.slice(-140));
  const stationLine = ready ? await sheetDoc().locator('p.note', { hasText: 'Nearest station:' }).textContent() : '';
  ok(/^Nearest station: [^,]+, \d+ m in a straight line\.$/.test(stationLine), 'the report names the nearest station, from the same function as the front page', stationLine.slice(-120));
  // THE REPORT AS THE SITE SHOWS IT (Bill's pick C, 2026-11-11): the air is the full map's charts and key, the planes the
  // front page's chart, the road the map's bars, the headline the answer card's sentence, the district's shares the
  // caption of its chart; each read here from the page the free copy draws.
  const kewSensor = nearestTo(sensorFile.sites, 51.476982, -0.285639);
  const airKey = ready ? (await sheetDoc().locator('ul.air-key li').allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim()) : [];
  ok(airKey.some((t) => t.startsWith(`${kewSensor.name} `) && t.includes('Breathe London sensor, low-cost, provisional.')), 'the report names the nearest Breathe London sensor in the air key, in the full map\'s words', JSON.stringify(airKey));
  const drawn = ready
    ? await page.evaluate(() => {
        const d = document.getElementById('sheet').contentDocument;
        return {
          lead: d.querySelector('p.lead')?.textContent || '',
          planes: d.querySelectorAll('.planes svg[data-planes-chart]').length,
          air: [...d.querySelectorAll('svg[data-air-chart]')].map((s) => s.dataset.airChart),
          road: d.querySelectorAll('.road .t-bars .t-bar').length,
          // The district chart needs postcodes.io's bulk lookup, which this file's stub answers 404, so the free copy
          // draws none here: its caption is held by tests/street-report.mjs, and here only where a chart is drawn.
          district: d.querySelectorAll('.district').length,
          fact: d.querySelector('.district .cap.fact')?.textContent || '',
          shows: [...d.querySelectorAll('h2, h3')].some((h) => h.textContent === 'What this shows'),
        };
      })
    : {};
  ok(
    /^On most days, about \d+ Heathrow planes a day pass over TW9 3PZ$/.test(drawn.lead) && drawn.planes === 1 && drawn.air.join() === 'no2,pm25' &&
      drawn.road === 2 && (drawn.district ? /^Of the [\d,]+ postcodes in TW9 on DEFRA's map, \d+% are quieter than this one and \d+% are louder\.$/.test(drawn.fact) : drawn.fact === '') && !drawn.shows,
    "the report leads with the site's headline and draws the site's planes, air and road pictures, its district's shares under the chart, and no line a tile already says",
    JSON.stringify(drawn)
  );
  ok(foot.includes(sensorFile.attribution), "the report's sources carry Breathe London's credit word for word", foot.slice(-300));
  const reportSay = ready
    ? await sheetDoc().locator('p.say').evaluate((p) => [...p.querySelectorAll('a.chip')].map((a) => a.getAttribute('href')))
    : [];
  const reportWrong = ready ? await sheetDoc().locator('p.say .wrong').evaluate((p) => p.querySelector('a')?.getAttribute('href')) : '';
  ok(
    reportSay.includes('https://webtrak.emsbk.com/lhr6') && reportSay.includes('https://airspacechange.caa.co.uk/having-your-say/') &&
      reportWrong === `mailto:support@skyscore.co.uk?subject=${encodeURIComponent('Correction: TW9 3PZ')}`,
    'the report says where to have your say and how to report a figure that looks wrong, from the same functions as the front page',
    JSON.stringify({ reportSay, reportWrong })
  );
  // PROTECTION FOR THE FREE COPY (Bill, 2026-10-06: "people can screenshot and maybe edit it"): a
  // watermark, a reference tied to the figures and the day, a check link with a QR code, the terms line.
  const today = new Date().toISOString().slice(0, 10);
  const free = await page.evaluate(() => {
    const d = document.getElementById('sheet').contentDocument;
    const m = d.querySelector('.free-copy-mark');
    const box = d.querySelector('.free-copy-check');
    return {
      // A tiled image since 2026-10-16 (M-10): the line is read from its data, and the image must be there.
      marks: m && /^url\("data:image\/svg\+xml/.test(d.defaultView.getComputedStyle(m).backgroundImage) ? 1 : 0,
      line: m?.dataset.line || '',
      hidden: m?.getAttribute('aria-hidden'),
      events: m ? d.defaultView.getComputedStyle(m).pointerEvents : '',
      ref: (box?.textContent.match(/Reference ([A-Z2-9]{4}-[A-Z2-9]{4})/) || [])[1] || '',
      link: box?.querySelector('a')?.getAttribute('href') || '',
      terms: /section 4, underflight\.app\/terms/.test(box?.textContent || ''),
    };
  });
  // Nothing of the report is cut off: the frame is as tall as its content once the fonts are in.
  // It was measured once, before the fonts arrived, and the check block landed in the clipped strip.
  await page.evaluate(() => document.getElementById('sheet').contentDocument.fonts.ready);
  await page.waitForTimeout(150);
  const clip = await page.evaluate(() => {
    const f = document.getElementById('sheet');
    const box = f.contentDocument.querySelector('.free-copy-check').getBoundingClientRect();
    return { frame: f.clientHeight, checkBottom: Math.ceil(box.bottom) };
  });
  ok(clip.checkBottom <= clip.frame, 'the whole report shows in its frame, the check block included, once the fonts have arrived', JSON.stringify(clip));
  // THE THREE-PAGE BUILD (2026-11-12): the free copy is the same three sections as the printed report, and its details box
  // states the reference its check block gives (one holder, js/street_report.mjs reportReference).
  const three = ready
    ? await page.evaluate(() => {
        const d = document.getElementById('sheet').contentDocument;
        return {
          pages: d.querySelectorAll('section.page').length,
          cards: d.querySelectorAll('.cards .card').length,
          detailsRef: (d.querySelector('.details')?.textContent.match(/reference ([A-Z2-9]{4}-[A-Z2-9]{4})/) || [])[1] || '',
          // A footer inside a section is no landmark, so a name on it is prohibited and unheard (audit M-5, 2026-11-12).
          namedFooters: d.querySelectorAll('section footer[aria-label]').length,
        };
      })
    : {};
  ok(three.pages === 3 && three.cards >= 3 && three.detailsRef && three.detailsRef === free.ref,
    'the free copy is the three-page report, with its cards, and its details state the same reference as its check block', JSON.stringify({ ...three, checkRef: free.ref }));
  ok(three.namedFooters === 0, "the report's sources footer, inside its last page, carries no name: it is not a landmark (audit M-5)", JSON.stringify(three));
  ok(
    free.marks === 1 && free.line.startsWith('Personal use only · TW9 3PZ · ') && free.hidden === 'true' && free.events === 'none',
    'the free copy is watermarked with its postcode and date, out of the way of screen readers and the pointer',
    JSON.stringify(free)
  );
  const wantLink = `https://underflight.app/reports/street/?postcode=TW9%203PZ&made=${today}&ref=${free.ref.replace('-', '')}`;
  ok(free.ref !== '' && free.link === wantLink && free.terms, 'the free copy carries a reference, a check link for that reference and day, and the terms line', `${free.ref} ${free.link}`);
  // WHOLE DEVICE PIXELS PER MODULE, CRISP EDGES (2026-10-09). At a fixed 132 px a module was 2.69 px and
  // anti-aliased, and the decode below failed on some days' patterns and not others: it went red on an
  // unchanged tree. Asserted here, not left to the decode, because whether a blurred code decodes depends
  // on the date. Measured over 80 links (see js/street_report_page.mjs), and checked again at 150% below.
  const qrShape = (frame) =>
    frame.locator('.free-copy-check svg').evaluate((s) => {
      const dpr = s.ownerDocument.defaultView.devicePixelRatio;
      const perModule = (s.getBoundingClientRect().width * dpr) / Number(s.dataset.modules);
      return { dpr, perModule: Math.round(perModule * 1000) / 1000, crisp: s.ownerDocument.defaultView.getComputedStyle(s).shapeRendering };
    });
  const wholeModules = (q) => q.perModule >= 3 && Math.abs(q.perModule - Math.round(q.perModule)) < 0.02 && q.crisp === 'crispedges';
  const qr1 = await qrShape(sheetDoc());
  ok(wholeModules(qr1), 'its QR code is drawn at whole device pixels per module, with crisp edges', JSON.stringify(qr1));
  // The QR code is DECODED, by OpenCV: a code that scans to the wrong address would be worse than none.
  // Enlarged first (nearest-neighbour, on a white border), from a screenshot at the context's own scale.
  // Read by OpenCV's Aruco-based reader first, the classic one only if it finds nothing (2026-12-02): on 2 Dec the
  // classic reader read NOTHING from the 100% and 390 px codes on an unchanged tree (the date and reference are in
  // the pattern), and read one same code at x4 but not at x2, x5 or x8; the Aruco reader read all four codes, at every
  // enlargement, to exactly the check link. Either reader returns the code's own content or nothing, never another
  // address, so a wrong link still fails; "drawn at whole device pixels" is held by its own check above.
  const decodeQr = async (frame) => {
    const png = join(tmpdir(), `skyscore-qr-${process.pid}.png`);
    let out;
    try {
      await frame.locator('.free-copy-check svg').screenshot({ path: png });
      out = execFileSync(
        'python',
        [
          '-c',
          'import cv2,sys\nimg=cv2.imread(sys.argv[1])\nimg=cv2.resize(img,None,fx=4,fy=4,interpolation=cv2.INTER_NEAREST)\nimg=cv2.copyMakeBorder(img,40,40,40,40,cv2.BORDER_CONSTANT,value=(255,255,255))\nt=cv2.QRCodeDetectorAruco().detectAndDecode(img)[0]\nprint(t or cv2.QRCodeDetector().detectAndDecode(img)[0])',
          png,
        ],
        { encoding: 'utf8' }
      ).trim();
    } catch (e) {
      out = `(could not decode: ${String(e.message).split('\n')[0]})`;
    }
    await unlink(png).catch(() => {});
    return out;
  };
  const decoded = await decodeQr(sheetDoc());
  ok(decoded === wantLink, 'its QR code scans to exactly that check link', decoded);
  // AT 150% DISPLAY SCALING, the commonest Windows setting and the worst case for a fixed CSS size: 3 CSS px
  // a module is 4.5 device px, and that decoded 47 of 80 links. A context of its own, same stubs.
  {
    const scaled = await browser.newContext({ viewport: { width: 1366, height: 820 }, deviceScaleFactor: 1.5 });
    await scaled.route(OFFSITE, stubOffsite);
    const sp = await scaled.newPage();
    await sp.goto(`${BASE}reports/street/`, { waitUntil: 'domcontentloaded' });
    await sp.fill('#pc', 'TW9 3PZ');
    await sp.press('#pc', 'Enter');
    await sp.waitForFunction(() => /ready below/.test(document.getElementById('status').textContent), null, { timeout: 20000 }).catch(() => {});
    const frame = sp.frameLocator('#sheet');
    const ready = (await frame.locator('.free-copy-check svg').count()) > 0;
    const qr15 = ready ? await qrShape(frame) : { missing: true };
    const link15 = ready ? await frame.locator('.free-copy-check a').getAttribute('href') : '';
    const dec15 = ready ? await decodeQr(frame) : '(no report)';
    ok(ready && qr15.dpr === 1.5 && wholeModules(qr15) && dec15 === link15, 'at 150% display scaling its QR code is still whole device pixels per module, and scans', `${JSON.stringify(qr15)} | ${dec15}`);
    await scaled.close();
  }
  // ONE DAY ON THE WHOLE COPY (audit 2026-10-09 M-6). At 23:30 UTC on 9 October, London's clock reads
  // 00:30 on the 10th: "Prepared" read the local clock and said 10 October while the watermark, the
  // reference and the check link said the 9th, and a copy that disagrees with itself reads as tampered.
  {
    const late = await browser.newContext({ viewport: { width: 1366, height: 820 }, timezoneId: 'Europe/London' });
    await late.route(OFFSITE, stubOffsite);
    const lp = await late.newPage();
    await lp.clock.setFixedTime(new Date('2026-10-09T23:30:00Z'));
    await lp.goto(`${BASE}reports/street/`, { waitUntil: 'domcontentloaded' });
    await lp.fill('#pc', 'TW9 3PZ');
    await lp.press('#pc', 'Enter');
    await lp.waitForFunction(() => /ready below/.test(document.getElementById('status').textContent), null, { timeout: 20000 }).catch(() => {});
    const dates = await lp.evaluate(() => {
      const d = document.getElementById('sheet').contentDocument;
      return {
        local: new Date().toLocaleDateString('en-GB'),
        prepared: (d?.querySelector('footer')?.textContent.match(/Prepared ([^.]+)\./) || [])[1] || '',
        mark: d?.querySelector('.free-copy-mark')?.dataset.line.split(' · ')[2] || '',
        made: (d?.querySelector('.free-copy-check')?.textContent.match(/made ([^.]+)\./) || [])[1] || '',
        link: d?.querySelector('.free-copy-check a')?.getAttribute('href') || '',
      };
    });
    ok(
      dates.local === '10/10/2026' &&
        dates.prepared === '9 October 2026' &&
        dates.mark === '9 October 2026' &&
        dates.made === '9 October 2026' &&
        dates.link.includes('&made=2026-10-09&'),
      'a copy made at 00:30 London time on the 10th (23:30 UTC on the 9th) carries one day throughout: Prepared, watermark, reference and check link',
      JSON.stringify(dates)
    );
    await late.close();
  }
  // REFLOW ON A PHONE (audit 2026-10-09 I-6, WCAG 1.4.10). The free copy was a fixed 794 px A4 page in a
  // sideways scroller: at 390 px wide, 358 px of 826 showed and every line ran off the edge. Under 600 px it
  // now reads top to bottom; the map alone scrolls sideways, opened on the pin, and is a tab stop only then.
  // On a wide screen it is the A4 page it was, the routes a table, the map no tab stop.
  const wide = await page.evaluate(() => {
    const f = document.getElementById('sheet');
    const d = f.contentDocument;
    const td = d.querySelector('tbody td');
    return { frame: f.clientWidth, cell: td ? d.defaultView.getComputedStyle(td).display : null, mapStop: d.querySelector('.map-scroll')?.hasAttribute('tabindex') ?? null };
  });
  ok(wide.frame === 794 && wide.cell === 'table-cell' && wide.mapStop === false, 'on a wide screen the free report is still the A4 page: 794 px, the routes a table, the map no tab stop', JSON.stringify(wide));
  for (const vp of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
    const phone = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await phone.route(OFFSITE, stubOffsite);
    const pp = await phone.newPage();
    await pp.goto(`${BASE}reports/street/`, { waitUntil: 'domcontentloaded' });
    await pp.fill('#pc', 'TW9 3PZ');
    await pp.press('#pc', 'Enter');
    await pp.waitForFunction(() => /ready below/.test(document.getElementById('status').textContent), null, { timeout: 20000 }).catch(() => {});
    await pp.evaluate(() => document.getElementById('sheet')?.contentDocument?.fonts.ready);
    await pp.waitForTimeout(200);
    const r = await pp.evaluate(() => {
      const f = document.getElementById('sheet');
      const d = f?.contentDocument;
      if (!d?.querySelector('h1')) return { made: false };
      const map = d.querySelector('.map-scroll');
      const words = [...d.querySelectorAll('h1, h2, h3, p, li, td, .key')].filter((e) => !e.closest('.map-scroll'));
      const pin = map?.querySelector('.pin')?.getBoundingClientRect();
      const box = map?.getBoundingClientRect();
      const height = d.querySelector('tbody td:nth-child(4)');
      return {
        made: true,
        // The defect itself: the old page scrolled INSIDE .sheet-wrap, so neither the page nor the
        // frame scrolled while the A4 frame ran 400 px past the screen's edge.
        frameFits: f.getBoundingClientRect().right <= document.documentElement.clientWidth,
        wrapScrolls: document.querySelector('.sheet-wrap').scrollWidth > document.querySelector('.sheet-wrap').clientWidth,
        pageScrolls: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        frameScrolls: d.documentElement.scrollWidth > d.documentElement.clientWidth,
        textRunsTo: Math.ceil(Math.max(...words.map((e) => e.getBoundingClientRect().right))),
        frameWidth: d.documentElement.clientWidth,
        mapScrolls: map ? map.scrollWidth > map.clientWidth : null,
        mapStop: map?.getAttribute('tabindex') === '0',
        pinInView: Boolean(pin && box && pin.left >= box.left && pin.right <= box.right),
        heightLabel: height ? d.defaultView.getComputedStyle(height, '::before').content : '',
        tilesPerRow: d.defaultView.getComputedStyle(d.querySelector('.keys')).gridTemplateColumns.split(' ').length,
      };
    });
    ok(
      r.made && r.frameFits && !r.wrapScrolls && !r.pageScrolls && !r.frameScrolls && r.textRunsTo <= r.frameWidth && r.tilesPerRow === 2 && /^"Height: "$/.test(r.heightLabel),
      `at ${vp.width} px the free report reflows: no sideways scroll, every line inside the frame, two tiles a row, route lines labelled from their column headings`,
      JSON.stringify(r)
    );
    ok(r.mapScrolls && r.mapStop && r.pinInView, `at ${vp.width} px the map keeps a legible width in its own scroller, opened on the postcode's pin, and is a tab stop`, JSON.stringify(r));
    const fl = pp.frameLocator('#sheet');
    const decodedPhone = r.made ? await decodeQr(fl) : '(no report)';
    const linkPhone = r.made ? await fl.locator('.free-copy-check a').getAttribute('href') : '';
    ok(decodedPhone === linkPhone && linkPhone !== '', `at ${vp.width} px its QR code still scans to its check link`, decodedPhone);
    await phone.close();
  }
  // The check: the genuine reference matches, one changed character does not, a malformed one is ignored.
  const checkWith = async (ref) => {
    await page.goto(`${BASE}reports/street/?postcode=TW9%203PZ&made=${today}&ref=${ref}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => /ready below|outside the city|answered|reached/.test(document.getElementById('status').textContent), null, { timeout: 20000 });
    return page.locator('#check-result').evaluate((el) => ({ hidden: el.hidden, cls: el.className, text: el.textContent }));
  };
  const genuine = free.ref.replace('-', '');
  const okCheck = await checkWith(genuine);
  const badCheck = await checkWith(genuine.slice(0, 7) + (genuine[7] === 'A' ? 'B' : 'A'));
  const junk = await checkWith('NOT-A-REF');
  ok(
    !okCheck.hidden && /\bok\b/.test(okCheck.cls) && /matches/.test(okCheck.text) && /compare every figure on your copy/.test(okCheck.text) &&
      !badCheck.hidden && /\bbad\b/.test(badCheck.cls) && /does not match/.test(badCheck.text) &&
      junk.hidden,
    'a check link confirms the genuine reference, flags one changed character, and ignores a malformed one',
    JSON.stringify({ okCheck, badCheck, junk: junk.hidden })
  );
  const img = await sheetDoc().locator('svg image').getAttribute('href');
  ok(img === '/data/aircraft-noise-london-lden.png' && (await page.request.get(`${BASE}data/aircraft-noise-london-lden.png`)).status() === 200, 'its map draws DEFRA\'s London picture from an address the site serves', img);
  const est = await makeReport('NW1 7PJ');
  const estTiles = await sheetDoc().locator('.key').allTextContents();
  ok(/ready below/.test(est) && estTiles.some((t) => t.startsWith('9.0/10') && /ESTIMATE/.test(t)), 'an unmeasured postcode shows the estimate and calls it one', estTiles.join(' | '));
  const outside = await makeReport('EX1 1HS');
  ok(/outside the city regions/.test(outside) && !(await page.locator('#result').evaluate((r) => r.classList.contains('is-open'))), 'a postcode outside every city is told so and gets no report (the endpoint\'s 10.0 is from nothing nearby)', outside);
  const bad = await makeReport('NOT A PC!');
  ok(/does not look like a UK postcode/.test(bad), 'a string that is not a postcode is refused before anything is asked of the network', bad);
  // AN OUTAGE IS NOT "NOT COUNTED" (audit 2026-11-19 I-3): the planes figures are part of a copy's reference, so a planes
  // file that fails to load stops the copy and says why; only a district file's 404 means the district is not counted.
  const failing = '**/data/planes/airports.json';
  await page.route(failing, (r) => r.fulfill({ status: 503, body: 'down' }));
  const down = await makeReport('TW9 3PZ');
  await page.unroute(failing);
  ok(/The planes file answered 503/.test(down) && !(await page.locator('#result').evaluate((r) => r.classList.contains('is-open'))),
    'a planes file that fails to load stops the copy and says so, never a copy made without its planes', down);
  const uncountedDistrict = '**/data/planes/TW9.json';
  await page.route(uncountedDistrict, (r) => r.fulfill({ status: 404, body: 'Not found' }));
  const uncounted = await makeReport('TW9 3PZ');
  await page.unroute(uncountedDistrict);
  const planesCharts = /ready below/.test(uncounted)
    ? await page.evaluate(() => document.getElementById('sheet').contentDocument.querySelectorAll('.planes svg[data-planes-chart]').length)
    : -1;
  ok(/ready below/.test(uncounted) && planesCharts === 0, 'a district with no planes file (a 404) is not counted: the copy is made, with no planes chart', `${uncounted} | charts ${planesCharts}`);
}

// 18b. ENGAGEMENT IS COUNTED, ONCE, AND ONLY FOR A PERSON'S ACTIONS (ROADMAP 3b, 2026-10-07).
// GoatCounter has no bounce rate, so the page sends `front-engaged` at the first thing a visitor
// does, and each way in once. A stand-in records the calls (the real script is a third party, and
// this run aborts every third-party request). A deep link searches at boot and must send nothing.
{
  const gcPage = await context.newPage();
  await gcPage.addInitScript(() => {
    window.__gc = [];
    window.goatcounter = { count: (v) => window.__gc.push(v.path) };
  });
  // Our own counter (js/count.mjs, since 2026-10-11) is served from this origin, so it would load
  // and replace the stand-in; GoatCounter's script was third-party and aborted. Section 8a holds
  // what the real module sends.
  await gcPage.route('**/js/count.mjs', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));
  const sent = () => gcPage.evaluate(() => window.__gc.slice());
  await gcPage.goto(`${BASE}?postcode=TW9%203PZ`, { waitUntil: 'domcontentloaded' });
  await gcPage.waitForFunction(() => document.getElementById('answer')?.classList.contains('is-open'), null, { timeout: 15000 }).catch(() => {});
  const afterDeepLink = await sent();
  ok(afterDeepLink.length === 0, 'a deep link that searches at boot is not counted as engagement', JSON.stringify(afterDeepLink));

  await gcPage.goto(BASE, { waitUntil: 'domcontentloaded' });
  await gcPage.fill('#pc', 'NW1 7PJ');
  await gcPage.press('#pc', 'Enter');
  await gcPage.fill('#pc', 'M22 5RX');
  await gcPage.press('#pc', 'Enter');
  await pickCity(gcPage, 'manchester');
  await gcPage.waitForTimeout(300);
  const ways = await sent();
  ok(
    JSON.stringify(ways) === JSON.stringify(['event/front-engaged', 'event/front-search', 'event/front-city']),
    'engagement: one front-engaged at the first action, then each way in once (a second search is not counted again)',
    JSON.stringify(ways)
  );
  await gcPage.close();
}

// 18c. A VOTE FOR WHERE THE MAP GOES NEXT IS A COUNT, NOT A FORM (Bill, 2026-10-13). A visitor the map does
// not cover can vote for their council area (from an uncovered postcode) or a country (from a search that finds
// nothing, or a US ZIP outside the Bay Area). Each vote is one GoatCounter event: the council area or a code from
// a fixed list, never the postcode and never free text, once per place per page view. The stand-in records the
// whole event, so a postcode anywhere in it (path or title) fails here.
{
  const voteAs = await context.newPage();
  await voteAs.addInitScript(() => {
    window.__gc = [];
    window.goatcounter = { count: (v) => window.__gc.push(`${v.path}|${v.title}`) };
  });
  await voteAs.route('**/js/count.mjs', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));
  const votes = async () => (await voteAs.evaluate(() => window.__gc.slice())).filter((e) => e.startsWith('event/want/'));
  const searchFor = async (q) => { await voteAs.fill('#pc', q); await voteAs.press('#pc', 'Enter'); };
  await voteAs.goto(BASE, { waitUntil: 'domcontentloaded' });
  await voteAs.waitForFunction(() => document.querySelectorAll('#map .boro').length > 0, null, { timeout: 15000 });

  await searchFor('EX1 1HS');
  await voteAs.waitForSelector('#ans-want:not([hidden]) button', { timeout: 10000 });
  const areaButton = voteAs.locator('#ans-want button');
  await areaButton.click();
  // A second click, as a person can make on a button marked aria-disabled (Playwright will not, so dispatch it).
  await areaButton.evaluate((b) => b.click());
  const afterArea = await votes();
  ok(JSON.stringify(afterArea) === JSON.stringify(['event/want/uk/exeter|Want covered: Exeter']),
    'vote: an uncovered postcode counts its council area once, and no postcode is sent', JSON.stringify(afterArea));
  ok((await areaButton.textContent()) === 'Thank you' && await areaButton.evaluate((b) => b === document.activeElement),
    'vote: the button says thank you (never "counted") and keeps keyboard focus', await areaButton.textContent());

  await searchFor('TW9 3PZ');
  await voteAs.waitForFunction(() => document.querySelector('#ans-title')?.textContent === 'TW9 3PZ', null, { timeout: 10000 });
  ok(await voteAs.locator('#ans-want').isHidden(), 'vote: a covered postcode carries no vote offer, and the last one is gone');

  await searchFor('Paris');
  await voteAs.waitForSelector('#want-country:not([hidden]) select', { timeout: 10000 });
  const go = voteAs.locator('#want-country button');
  await go.click(); // nothing chosen: nothing sent
  await voteAs.selectOption('#want-country select', 'fr');
  await go.click();
  await voteAs.selectOption('#want-country select', 'de');
  ok((await go.textContent()) === 'Count my vote', 'vote: choosing another country brings the button back');
  await go.click();
  const countries = (await votes()).slice(1);
  ok(JSON.stringify(countries) === JSON.stringify(['event/want/country/fr|Want covered: France', 'event/want/country/de|Want covered: Germany']),
    'vote: a search that finds nothing offers a fixed country list; nothing is sent until one is chosen', JSON.stringify(countries));
  ok((await voteAs.locator('#want-country input, #want-country textarea').count()) === 0, 'vote: there is no free-text box to type an address into');

  await searchFor('60601');
  await voteAs.waitForSelector('#want-country:not([hidden]) select', { timeout: 10000 });
  ok((await voteAs.locator('#want-country select').inputValue()) === 'us', 'vote: a US ZIP outside the Bay Area offers the list with the United States chosen');
  await voteAs.close();
}

// 18d. FIND AREAS (Bill, 2026-10-14, after Path came up at LGM #6): the panel's second tab, which lists the
// council areas whose published figures meet the reader's choices and shades them on the map beside it as
// each choice is made. The expected list is computed HERE from the CSV with the cuts written out, so a cut
// that drifts in the engine reds here as well as in tests/test_fit_conditions_mirror.py. Also held: real
// tabs (arrow keys, one tab stop, panels that exist); a blank figure is never a pass; nothing chosen
// shades nothing; a row under the pointer or keyboard outlines its area; the card replaces the list and
// closing it returns focus to the row; the map and the list stay on the same region both ways; the
// postcode tab takes the shading away; and the only count is that the tab was opened.
{
  const fp = await context.newPage();
  await fp.addInitScript(() => {
    window.__gc = [];
    window.goatcounter = { count: (v) => window.__gc.push(`${v.path}|${v.title}`) };
  });
  await fp.route('**/js/count.mjs', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));
  fp.on('pageerror', (e) => errors.push(String(e)));
  await fp.goto(BASE, { waitUntil: 'domcontentloaded' });
  await fp.waitForSelector('.tabs:not([hidden]) #tab-find', { timeout: 15000 });
  await fp.waitForSelector('#map .boro', { timeout: 15000 });
  const listed = () => fp.locator('#fit-list button[data-borough]').evaluateAll((bs) => bs.map((b) => b.dataset.borough));
  const shadedNames = () => fp.locator('#map .boro.is-fit').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label').replace(/, fits your choices: open its figures$/, '')));
  const UK = CSV.filter((r) => r.ons_code);
  const num = (v) => (v === '' ? null : Number(v));
  const order = (a, b) => (Number(b.score || -1) - Number(a.score || -1)) || (Number(a.avg_price_gbp) - Number(b.avg_price_gbp));
  // The search panel's tabs only (`.panel`): the walkthrough and the code samples below the map have tab lists of their
  // own since front-page-v3 (2026-11-03), and an unscoped locator would match three selected tabs.
  const selectedTab = () => fp.locator('.panel [role="tab"][aria-selected="true"]').getAttribute('id');

  // Real tabs: two, each naming a real panel, one tab stop, the arrow keys move and select.
  const tabs = await fp.locator('.panel [role="tablist"] [role="tab"]').evaluateAll((ts) => ts.map((t) => [t.id, t.getAttribute('aria-controls'), t.tabIndex, Boolean(document.getElementById(t.getAttribute('aria-controls'))?.matches('[role="tabpanel"]'))]));
  ok(JSON.stringify(tabs) === JSON.stringify([['tab-check', 'panel-check', 0, true], ['tab-find', 'panel-find', -1, true]]),
    'find: two real tabs, each controlling a real panel, with one tab stop', JSON.stringify(tabs));
  await fp.locator('#tab-check').focus();
  await fp.keyboard.press('ArrowRight');
  ok((await selectedTab()) === 'tab-find' && await fp.evaluate(() => document.activeElement?.id === 'tab-find'), 'find: the right arrow moves to "Find areas" and selects it');
  ok(await fp.locator('#panel-find').isVisible() && await fp.locator('#panel-check').isHidden(), 'find: its panel shows and the postcode panel hides');
  ok((await fp.locator('#fit-where').inputValue()) === 'london', 'find: the list starts on the region the map shows');
  ok((await listed()).length === 0 && /^Choose a price/.test(await fp.locator('#fit-count').textContent())
    && (await fp.locator('#map .boro.is-fit').count()) === 0 && await fp.locator('#toggle-fit').isHidden(),
  'find: with nothing chosen, nothing is listed or shaded, and it says what to do');

  // London, under £750,000, away from aircraft noise, close to a station: the list and the map are the CSV's answer.
  // (£750,000 since 2026-10-16: "away from aircraft noise" now also needs no route across the area, which left
  // Sutton alone under £600,000, and the hover checks below need three.)
  await fp.selectOption('#fit-budget', '750000');
  await fp.getByLabel('aircraft noise').check();
  await fp.getByLabel('a station').check();
  const want = UK.filter((r) => r.city === 'london' && num(r.avg_price_gbp) <= 750000 && quietAndClear(r) && num(r.rail_within_800m_pct) >= 50)
    .sort(order).map((r) => r.borough);
  const got = await listed();
  ok(want.length > 0 && JSON.stringify(got) === JSON.stringify(want), 'find: the list is exactly the CSV areas that meet all three, highest score first', `${got.join(', ')} vs ${want.join(', ')}`);
  ok((await fp.locator('#fit-count').textContent()).startsWith(`${want.length} of the 33 council areas in London`), 'find: the count says how many of how many', await fp.locator('#fit-count').textContent());
  const firstRow = fp.locator('#fit-list .find-row').first();
  const top = csvRow(want[0]);
  ok((await firstRow.locator('.find-score').textContent()) === `${top.score} Underflight score` && (await firstRow.locator('.find-price').textContent()) === `average £${Math.round(Number(top.avg_price_gbp) / 1000)}k`,
    'find: a row carries its average price and Underflight score from the CSV', `${await firstRow.locator('.find-price').textContent()} / ${await firstRow.locator('.find-score').textContent()}`);
  const shaded = (await shadedNames()).sort();
  ok(JSON.stringify(shaded) === JSON.stringify([...want].sort()), 'find: the map shades exactly the areas listed, as the choices are made, and says so in their labels', shaded.join(', '));
  const toggleFit = fp.locator('#toggle-fit');
  ok(await toggleFit.isVisible() && (await toggleFit.getAttribute('aria-pressed')) === 'true', 'find: the legend shows a "Fits your choices" switch, on');
  await toggleFit.click();
  ok((await fp.locator('#map .boro.is-fit').count()) === 0 && (await toggleFit.getAttribute('aria-pressed')) === 'false', 'find: and the switch turns the shading off');
  await toggleFit.click();

  // A row under the pointer, or reached by keyboard, outlines its area on the map.
  await fp.locator('#fit-list .find-row').nth(1).hover();
  const hot = await fp.locator('#map .boro.is-hot').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label').split(',')[0].split(':')[0]));
  ok(hot.length === 1 && hot[0] === want[1], 'find: hovering a row outlines its area on the map', hot.join(', '));
  await fp.locator('#fit-list button[data-borough]').nth(2).focus();
  const hotKey = await fp.locator('#map .boro.is-hot').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label').split(',')[0].split(':')[0]));
  ok(hotKey.length === 1 && hotKey[0] === want[2], 'find: and so does focusing one by keyboard', hotKey.join(', '));

  // The shading follows the list when a choice changes.
  // Dropping "aircraft noise" widens the list (dropping the station would not: every quiet, clear area has one).
  await fp.getByLabel('aircraft noise').uncheck();
  const wider = UK.filter((r) => r.city === 'london' && num(r.avg_price_gbp) <= 750000 && num(r.rail_within_800m_pct) >= 50).length;
  ok((await fp.locator('#map .boro.is-fit').count()) === wider, 'find: the shading follows the list when a choice changes', `${await fp.locator('#map .boro.is-fit').count()} vs ${wider}`);
  // Audit 2026-10-16 M-17: the matches are outlined in a layer ABOVE the noise picture, which is multiplied over
  // the fill and muddied it; one outline per shaded area, and the layer after the picture in drawing order.
  const outlines = await fp.evaluate(() => {
    const img = document.getElementById('noise-image'), layer = document.querySelector('#map .fit-outlines');
    return {
      edges: document.querySelectorAll('#map .fit-outlines path.edge').length,
      above: Boolean(img && layer && (img.compareDocumentPosition(layer) & Node.DOCUMENT_POSITION_FOLLOWING)),
    };
  });
  ok(outlines.edges === wider && outlines.above, 'find: each area that fits is outlined above the noise picture', JSON.stringify(outlines));
  await fp.getByLabel('aircraft noise').check();

  // An area opens its card in place of the list; closing it brings the list back with focus on that row.
  await fp.locator('#fit-list button[data-borough]').first().click();
  await fp.waitForSelector('#borough.is-open', { timeout: 10000 });
  // The card sits IN the selected tab's panel (audit 2026-10-16 M-14): the panel stays shown, the list steps aside.
  ok((await fp.locator('#borough h2').textContent()) === want[0] && await fp.evaluate(() => document.activeElement?.matches('#borough h2'))
    && await fp.locator('#panel-find').isVisible() && await fp.locator('#fit-list').isHidden() && await fp.locator('#fit-form').isHidden()
    && await fp.evaluate(() => Boolean(document.querySelector('#panel-find > #borough'))),
    'find: a row opens its card in place of the list, inside the Find panel, with focus on its name', want[0]);
  ok((await fp.locator('#borough').getAttribute('aria-live')) === 'off', 'find: a card focus moves into is not also announced as a live region (M-15)');
  await fp.locator('#borough-close').click();
  ok(await fp.locator('#panel-find').isVisible() && await fp.evaluate((n) => document.activeElement?.dataset?.borough === n, want[0]),
    'find: closing the card brings the list back, with focus on the row it came from');

  // THE BUDGET IS A HARD LIMIT (Bill, 2026-10-14): nothing over it is offered, not even as a near miss.
  // London, under £400,000, away from aircraft noise and close to a station fits nowhere; Bromley, Camden,
  // Enfield and Hackney meet both choices but average more, and were offered as "the nearest" until then.
  await fp.selectOption('#fit-budget', '400000');
  const nearest = await listed();
  const overBudget = nearest.filter((b) => num(csvRow(b).avg_price_gbp) > 400000);
  const nearMisses = await fp.locator('#fit-list .find-miss em').allTextContents();
  ok(/^None of the 33 council areas in London meets all of these\. The nearest under £400,000 miss one:$/.test(await fp.locator('#fit-count').textContent())
    && nearest.length > 0 && overBudget.length === 0 && nearMisses.every((m) => !/budget/.test(m)),
  'find: the budget is a hard limit: nothing over it is offered, not even as a near miss', `${nearest.join(', ')} | over budget: ${overBudget.join(', ')}`);
  await fp.selectOption('#fit-budget', '200000');
  ok((await fp.locator('#fit-count').textContent()) === 'No council area in London averages under £200,000. Try a higher price or another region.' && (await listed()).length === 0,
    'find: a budget no area meets says so plainly, and lists nothing', await fp.locator('#fit-count').textContent());
  await fp.selectOption('#fit-budget', '750000');

  // A blank figure is unknown, not a pass: anywhere, away from busy roads. Cardiff publishes no road share,
  // and a blank read as a number is 0, which is UNDER the cut, so this is the condition that would wave it
  // through. (Schools could not catch that: a blank Progress 8 read as 0 fails "above average" by luck.)
  await fp.selectOption('#fit-where', { index: 0 });
  await fp.selectOption('#fit-budget', { index: 0 });
  await fp.getByLabel('aircraft noise').uncheck();
  await fp.getByLabel('a station').uncheck();
  await fp.getByLabel('busy roads').check();
  const noRoad = UK.filter((r) => r.road_noise_above_who_pct === '').map((r) => r.borough);
  const quietRoads = UK.filter((r) => r.road_noise_above_who_pct !== '' && num(r.road_noise_above_who_pct) < 50);
  await fp.locator('#fit-more').click();
  const roads = await listed();
  ok(noRoad.length > 0 && !roads.some((b) => noRoad.includes(b)), 'find: an area that publishes no road-noise figure is never listed as avoiding busy roads', roads.filter((b) => noRoad.includes(b)).join(', '));
  ok((await fp.locator('#fit-note').textContent()).includes(`${noRoad.length} more might fit`),
    'find: and the areas that do not publish it are counted as "might fit", not dropped silently', await fp.locator('#fit-note').textContent());
  ok(roads.length === quietRoads.length, `find: "Show all" lists every one of the ${quietRoads.length}`, String(roads.length));
  ok(await fp.evaluate(() => document.activeElement?.matches('#fit-list button[data-borough]')), 'find: and focus lands on the first area it revealed, not the top of the panel');
  const inView = quietRoads.filter((r) => r.city === 'london').length;
  ok((await fp.locator('#map .boro.is-fit').count()) === inView, 'find: with "anywhere", the map shades the part of the list in view', `${await fp.locator('#map .boro.is-fit').count()} vs ${inView}`);

  // Nothing fits: Greater Manchester, close to a station and away from aircraft noise. Choosing the region moves
  // the map there; the areas one condition away are named with what they miss; nothing is shaded.
  await fp.getByLabel('busy roads').uncheck();
  await fp.selectOption('#fit-where', 'manchester');
  await fp.getByLabel('aircraft noise').check();
  await fp.getByLabel('a station').check();
  await fp.waitForFunction(() => document.querySelector('#chips button[aria-pressed="true"]')?.dataset.city === 'manchester', null, { timeout: 15000 });
  const noneText = await fp.locator('#fit-count').textContent();
  const misses = await fp.locator('#fit-list .find-miss em').allTextContents();
  ok(/^None of the 10 council areas in Greater Manchester meets all of these/.test(noneText) && misses.length > 0 && misses.every((m) => /^(?:(?:more aircraft noise|fewer stations) \(|\d+ flight routes? cross(?:es)? it on the map$)/.test(m)),
    'find: choosing a region moves the map there; when nothing fits, the nearest are named with what they miss and by how much', `${noneText} / ${misses.join(' | ')}`);
  ok((await fp.locator('#map .boro.is-fit').count()) === 0 && await fp.locator('#toggle-fit').isHidden(), 'find: and nothing is shaded, so the switch goes');
  ok((await fp.evaluate(() => location.hash)) === '#find' && (await fp.evaluate(() => location.search)) === '?city=manchester',
    'find: the address keeps #find as the region changes, so a reload or a shared link comes back to the tab', await fp.evaluate(() => location.href));

  // The other way: a city chosen on the map becomes the list's region.
  await pickCity(fp, 'westmidlands');
  await fp.waitForFunction(() => document.getElementById('fit-where')?.value === 'westmidlands', null, { timeout: 10000 }).catch(() => {});
  ok((await fp.locator('#fit-where').inputValue()) === 'westmidlands', 'find: a city chosen on the map becomes the list\'s region too');

  // Audit 2026-10-16 M-13: on the Find tab "Skip to the search" lands on the Find controls (the postcode box
  // is in the hidden panel, so it went to <body>), and the address keeps #find.
  await fp.evaluate(() => document.querySelector('a.skip').focus());
  await fp.keyboard.press('Enter');
  ok(await fp.evaluate(() => document.activeElement?.id === 'fit-where' && location.hash === '#find'),
    'find: on the Find tab the skip link lands on its first control and keeps #find', await fp.evaluate(() => `${document.activeElement?.id}|${location.hash}`));

  // Audit 2026-10-16 M-12: a region the API scores and this map does not draw says so, and stops offering the map.
  if (await fp.locator('#fit-where option[value="cardiff"]').count()) {
    await fp.selectOption('#fit-where', 'cardiff');
    ok(/does not draw Cardiff's council areas/.test(await fp.locator('#fit-note').textContent()) && await fp.locator('#fit-mapjump').isHidden()
      && (await fp.locator('#chips button[aria-pressed="true"]').getAttribute('data-city')) === 'westmidlands',
    'find: a region the map does not draw says so, leaves the map where it was, and stops offering it', await fp.locator('#fit-note').textContent());
    await fp.selectOption('#fit-where', 'westmidlands');
  } else {
    ok(false, 'find: the list should offer Cardiff (an API-only region) for the undrawn-region check');
  }

  // Review 2026-10-15: a city the list does not hold (the open-data CSV is UK council areas) must
  // not leave a West Midlands list silently beside a New York map.
  await pickCity(fp, 'nyc');
  await fp.waitForFunction(() => /does not cover/.test(document.getElementById('fit-note')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
  ok(/showing New York, which this list does not cover/.test(await fp.locator('#fit-note').textContent()) && await fp.locator('#fit-mapjump').isHidden(),
    'find: on New York the list says the map is elsewhere, and stops offering to show its areas there', await fp.locator('#fit-note').textContent());

  // An area in another city, from "anywhere": the map switches to it.
  await fp.selectOption('#fit-where', { index: 0 });
  await fp.getByLabel('aircraft noise').uncheck();
  await fp.getByLabel('a station').uncheck();
  await fp.selectOption('#fit-budget', '200000');
  // The first area in a city the map DRAWS and is not showing: Cardiff, say, has no outlines to switch to.
  const drawn = new Set(['london', 'manchester', 'westmidlands', 'westyorkshire', 'southyorkshire', 'merseyside', 'tyneandwear', 'bristol', 'leicester', 'teesside']);
  const cheap = UK.filter((r) => num(r.avg_price_gbp) <= 200000).sort(order).find((r) => drawn.has(r.city) && r.city !== 'westmidlands');
  if (await fp.locator('#fit-more').count()) await fp.locator('#fit-more').click();
  await fp.locator(`#fit-list button[data-borough="${cheap.borough}"]`).click();
  await fp.waitForFunction((n) => document.querySelector('#borough.is-open h2')?.textContent === n, cheap.borough, { timeout: 15000 });
  ok((await fp.locator('#chips button[aria-pressed="true"]').getAttribute('data-city')) === cheap.city, 'find: an area in another city switches the map to that city', `${cheap.borough} (${cheap.city})`);

  // Review 2026-10-15: a list rebuilt while the card is open detaches the row that opened it, and
  // closing then focused the search box, hidden in the other tab: focus fell to <body>.
  await fp.evaluate(() => {
    const s = document.getElementById('fit-budget');
    s.value = '250000';
    s.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await fp.locator('#borough-close').click();
  const afterClose = await fp.evaluate(() => {
    const a = document.activeElement;
    return { el: a?.id || a?.tagName, inFind: Boolean(a?.closest('#panel-find')) || a?.id === 'tab-find' };
  });
  ok(afterClose.inFind, 'find: closing a card after the list was rebuilt keeps focus in the Find panel, never on the page body', JSON.stringify(afterClose));

  // Back to the postcode tab: the shading and its switch go, and the postcode panel is back.
  await fp.locator('#tab-check').click();
  ok((await fp.locator('#map .boro.is-fit').count()) === 0 && await fp.locator('#toggle-fit').isHidden() && await fp.locator('#panel-check').isVisible()
    && (await fp.evaluate(() => location.hash)) === '',
  'find: the postcode tab takes the shading, its switch and #find away');

  const events = await fp.evaluate(() => window.__gc.slice());
  ok(JSON.stringify(events) === JSON.stringify(['event/front-engaged|front-engaged', 'event/front-fit|front-fit', 'event/front-city|front-city']),
    'find: one count that the tab was opened, and nothing about what was chosen', JSON.stringify(events));
  await fp.close();
}

// 18e. FIND AREAS IS PART OF THE PAGE, NOT A HIDDEN TAB (Bill, 2026-10-14: "where are the options exactly",
// then "it can fit better on the website"). /#find opens the tab, and is not engagement (nobody has done
// anything); and the "Find an area that fits" row opens it (a card until front-page-v3, 2026-11-03, whose figure, the
// number of choices, was held here; the row carries no figure).
{
  const dp = await context.newPage();
  await dp.addInitScript(() => {
    window.__gc = [];
    window.goatcounter = { count: (v) => window.__gc.push(v.path) };
  });
  await dp.route('**/js/count.mjs', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));
  dp.on('pageerror', (e) => errors.push(String(e)));
  await dp.goto(`${BASE}#find`, { waitUntil: 'domcontentloaded' });
  await dp.waitForFunction(() => document.getElementById('tab-find')?.getAttribute('aria-selected') === 'true', null, { timeout: 15000 }).catch(() => {});
  ok((await dp.locator('#tab-find').getAttribute('aria-selected')) === 'true' && await dp.locator('#panel-find').isVisible(), 'find: /#find opens the Find areas tab');
  ok((await dp.evaluate(() => window.__gc.slice())).length === 0, 'find: and a link opening it is not counted as engagement', JSON.stringify(await dp.evaluate(() => window.__gc.slice())));
  await dp.locator('#tab-check').click();
  const row = dp.locator('.ways li', { has: dp.locator('a[href="#find"]') });
  await row.locator('a[href="#find"]').click();
  ok((await dp.locator('#tab-find').getAttribute('aria-selected')) === 'true' && await dp.evaluate(() => document.activeElement?.id === 'tab-find'),
    'find: the "Find an area that fits" row opens the tab, with focus on it');
  // Review 2026-10-23: a link down the page to the search ("Search a postcode" in "Who it is for", /#check) scrolled to
  // the hidden check panel and did nothing while Find areas was open. That button went with its card on 2026-11-23
  // (Bill's pick A); the walkthrough's "Check my area" (#pc) takes the same path. The Find tab is open here.
  await dp.locator('.walk-yours a[href="#pc"]').click();
  ok((await dp.locator('#tab-check').getAttribute('aria-selected')) === 'true' && await dp.locator('#panel-check').isVisible()
    && await dp.evaluate(() => document.activeElement?.id === 'pc'),
  'find: the walkthrough\'s "Check my area" brings the check tab back, with focus in the postcode box',
  await dp.evaluate(() => `${document.querySelector('[role="tab"][aria-selected="true"]')?.id}|${document.activeElement?.id}`));

  // Review 2026-10-15: an area opened from the list writes ?borough= with #find, and booting from
  // that link closed the card the link was for.
  await dp.goto(`${BASE}?city=london&borough=Camden#find`, { waitUntil: 'domcontentloaded' });
  await dp.waitForFunction(() => document.getElementById('tab-find')?.getAttribute('aria-selected') === 'true', null, { timeout: 15000 }).catch(() => {});
  await dp.waitForFunction(() => document.querySelector('#borough.is-open h2')?.textContent === 'Camden', null, { timeout: 15000 }).catch(() => {});
  ok((await dp.locator('#tab-find').getAttribute('aria-selected')) === 'true' && (await dp.locator('#borough.is-open h2').textContent().catch(() => '')) === 'Camden',
    'find: a shared link to an area on the Find tab opens with that area\'s card', await dp.evaluate(() => location.href));
  await dp.close();
}

// DESCRIBE WHAT YOU WANT, AND THE PLACE LIST (2026-11-02, Bill: a search "like other websites", "without imposing on
// privacy concerns"). The words are read in the browser into Find areas' own controls (js/find-words.mjs; its rules
// are tests/find-words.mjs): here, the DOM. The controls end as the words say, through their own path (the list and
// the map follow), the reading is shown back with what was not understood, and NOTHING typed leaves the page: no
// request after typing carries any of the words, nor the address bar. The postcode box offers the places it answers
// by name, from the rows the page holds.
{
  const wp = await context.newPage();
  await wp.route('**/js/count.mjs', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));
  wp.on('pageerror', (e) => errors.push(String(e)));
  await wp.goto(`${BASE}#find`, { waitUntil: 'domcontentloaded' });
  await wp.waitForFunction(() => document.getElementById('tab-find')?.getAttribute('aria-selected') === 'true', null, { timeout: 15000 }).catch(() => {});
  await wp.waitForFunction(() => document.querySelectorAll('#fit-where option').length > 1, null, { timeout: 15000 }).catch(() => {});
  // "zebrafinch" is a marker no file name holds: data files the map fetches may carry "station" or "quiet" in their
  // names, so the leak check looks for the marker and the price, never a word a real file could contain.
  const words = 'Quiet, near a station, under £450k in Greater Manchester, with good schools and a big garden zebrafinch';
  const asked = [];
  wp.on('request', (req) => asked.push(req.url()));
  await wp.locator('#fit-words').fill(words);
  await wp.locator('#fit-words-form button[type="submit"]').click();
  await wp.waitForFunction(() => !document.getElementById('fit-read').hidden, null, { timeout: 5000 }).catch(() => {});
  await wp.waitForTimeout(800); // let the region's change move the map and fetch what it fetches
  const set = await wp.evaluate(() => ({
    where: document.getElementById('fit-where').value,
    budget: document.getElementById('fit-budget').value,
    on: [...document.querySelectorAll('#fit-avoid input, #fit-want input')].filter((i) => i.checked).map((i) => i.id),
    read: document.getElementById('fit-read').textContent,
    live: document.getElementById('fit-read').getAttribute('aria-live'),
    listed: document.querySelectorAll('#fit-list button[data-borough]').length,
    href: location.href,
  }));
  ok(set.where === 'manchester' && set.budget === '400000'
    && JSON.stringify(set.on) === JSON.stringify(['fit-planes', 'fit-roads', 'fit-rail', 'fit-schools'])
    && set.read === 'Read as: Greater Manchester · under £400,000 (the nearest step under £450,000) · avoid aircraft noise, busy roads · want a station, good schools. Not understood: big, garden, zebrafinch.'
    && set.live === 'polite',
  'describe what you want: the words set the region, the nearest price step, the chips, and say what was read and what was not',
  JSON.stringify(set));
  const typed = ['zebrafinch', '450k', '£450'];
  const plain = (u) => { try { return decodeURIComponent(u).toLowerCase(); } catch { return u.toLowerCase(); } };
  const leaked = [...asked, set.href].filter((u) => typed.some((t) => plain(u).includes(t)));
  ok(leaked.length === 0, 'describe what you want: nothing typed leaves the page (no request, no address carries the words)', JSON.stringify(leaked.slice(0, 5)));
  // Words that set nothing change nothing and say so.
  const before = await wp.evaluate(() => [...document.querySelectorAll('#fit-avoid input, #fit-want input')].filter((i) => i.checked).map((i) => i.id).join());
  await wp.locator('#fit-words').fill('a big garden');
  await wp.locator('#fit-words').press('Enter');
  const after = await wp.evaluate(() => ({ on: [...document.querySelectorAll('#fit-avoid input, #fit-want input')].filter((i) => i.checked).map((i) => i.id).join(), read: document.getElementById('fit-read').textContent }));
  ok(after.on === before && /^Nothing to set from that\. Not understood: big, garden\./.test(after.read),
    'describe what you want: words that set nothing change nothing and say so (Enter submits too)', JSON.stringify(after));
  // A price under the lowest step sets no price, and says why instead of "not understood".
  const budgetBefore = await wp.evaluate(() => document.getElementById('fit-budget').value);
  await wp.locator('#fit-words').fill('under £150k');
  await wp.locator('#fit-words').press('Enter');
  const low = await wp.evaluate(() => ({ budget: document.getElementById('fit-budget').value, read: document.getElementById('fit-read').textContent }));
  ok(low.budget === budgetBefore && /^No price set: the lowest step is £200,000\. Nothing to set from that\./.test(low.read) && !/Not understood/.test(low.read),
    'describe what you want: a price under the lowest step is said back, never stretched or dropped', JSON.stringify(low));
  // The box (Bill's pick B, 2026-11-04): a first click shows what it takes, typing lists places and says what each is, and
  // a full postcode is offered as itself. A place name and a whole postcode are never sent while typing.
  {
  const boxAsked = [];
  wp.on('request', (r) => { if (/camd|sw5/i.test(r.url())) boxAsked.push(r.url()); });
  await wp.evaluate(() => { document.getElementById('tab-check')?.click(); window.scrollTo({ top: 0, behavior: 'instant' }); });
  await wp.click('#pc');
  const first = await wp.evaluate(() => ({ open: !document.getElementById('pc-list').hidden, expanded: document.getElementById('pc').getAttribute('aria-expanded'), options: [...document.querySelectorAll('#pc-list [role="option"]')].map((o) => o.dataset.value), foot: document.querySelector('#pc-list .pc-foot')?.textContent }));
  ok(first.open && first.expanded === 'true' && first.options.length === 3 && first.options.includes('Hounslow') && !first.foot,
    'a first click on the box shows one of each thing it takes, and promises nothing about what is sent', JSON.stringify(first));
  await wp.fill('#pc', 'camd');
  const camd = await wp.locator('#pc-list [role="option"]').allInnerTexts();
  ok(camd.length === 1 && /Camden/.test(camd[0]) && /Council area/.test(camd[0]), 'typing lists the places it answers by name and says what each is', JSON.stringify(camd));
  await wp.waitForTimeout(500); // past the pause: the next fill would cancel a lookup that was going to leave
  await wp.fill('#pc', 'sw5 9hp');
  const asPostcode = await wp.locator('#pc-list [role="option"]').allInnerTexts();
  ok(asPostcode.length === 1 && /SW5 9HP/.test(asPostcode[0]), 'a full postcode is offered as itself', JSON.stringify(asPostcode));
  await wp.waitForTimeout(500); // past the pause, so a request that was going to leave has left
  ok(boxAsked.length === 0, 'a place name and a whole postcode are not sent while typing', boxAsked.join(' '));
  // The start of a postcode is asked about after a pause (Bill's yes, 2026-11-05), and the list answers only what is in the box.
  {
    const asked = [];
    const isStart = (u) => u.hostname === 'api.postcodes.io' && u.pathname.endsWith('/autocomplete');
    const route = async (r) => {
      const text = new URL(r.request().url()).pathname.split('/')[2];
      asked.push(text);
      if (text === 'SW5') await new Promise((done) => setTimeout(done, 900)); // slower than the keystroke after it
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 200, result: text === 'SW5' ? ['SW5 0AA'] : ['SW5 9AA', 'SW5 9AB'] }) }).catch(() => {});
    };
    await wp.route(isStart, route);
    await wp.fill('#pc', 'sw5');
    await wp.waitForTimeout(350); // on its way, and slow
    await wp.fill('#pc', 'sw5 9');
    await wp.waitForSelector('#pc-list [role="option"]', { timeout: 3000 }).catch(() => {});
    await wp.waitForTimeout(1100); // past the slow reply
    const found = await wp.locator('#pc-list [role="option"]').allInnerTexts();
    ok(found.length === 2 && /SW5 9AA/.test(found[0]) && /Postcode/.test(found[0]), 'the start of a postcode is offered the rest', JSON.stringify(found));
    ok(!found.join().includes('SW5 0AA'), 'and a slower reply for older text never replaces it', JSON.stringify(found));
    ok(JSON.stringify(asked) === JSON.stringify(['SW5', 'SW59']), 'each start is asked about once, with no space', JSON.stringify(asked));
    const said = await wp.evaluate(() => document.querySelector('#pc-list + .pc-live')?.textContent);
    ok(said === '2 suggestions.', 'a screen reader is told the suggestions have arrived', String(said));
    const quick = asked.length;
    await wp.fill('#pc', 's');
    await wp.fill('#pc', 'sw');
    await wp.fill('#pc', 'sw1');
    await wp.fill('#pc', 'sw1a');
    await wp.fill('#pc', '');
    await wp.waitForTimeout(500);
    ok(asked.length === quick, 'text typed and gone inside the pause is never sent', JSON.stringify(asked));
    await wp.unroute(isStart, route);
  }
  await wp.fill('#pc', 'camd');
  await wp.keyboard.press('ArrowDown');
  const kb = await wp.evaluate(() => ({ active: document.getElementById('pc').getAttribute('aria-activedescendant'), chosen: document.querySelector('#pc-list [aria-selected="true"]')?.dataset.value }));
  await wp.keyboard.press('Escape');
  const shut = await wp.evaluate(() => ({ hidden: document.getElementById('pc-list').hidden, expanded: document.getElementById('pc').getAttribute('aria-expanded') }));
  ok(kb.chosen === 'Camden' && Boolean(kb.active) && shut.hidden && shut.expanded === 'false', 'Down picks a place for a screen reader too, and Escape closes the list', JSON.stringify({ kb, shut }));
  // A HINT IS SAID, AND IS NOT A LIST (audit M-10, 2026-11-09): "No place by that name yet" sat inside the listbox, where a
  // screen reader never reads a non-option, and the box said it was expanded with nothing to choose.
  await wp.fill('#pc', 'zzq');
  const hintNow = await wp.evaluate(() => ({ shown: !document.getElementById('pc-list').hidden, expanded: document.getElementById('pc').getAttribute('aria-expanded'),
    hidden: document.querySelector('#pc-list .pc-foot')?.getAttribute('aria-hidden'), said: document.querySelector('#pc-list + .pc-live')?.textContent }));
  await wp.waitForTimeout(450); // past the pause, when a hint is said
  const hintSaid = await wp.evaluate(() => document.querySelector('#pc-list + .pc-live')?.textContent);
  ok(hintNow.shown && hintNow.expanded === 'false' && hintNow.hidden === 'true' && !hintNow.said && /^No place by that name yet/.test(hintSaid || ''),
    'a hint shows, is not called a list, and is said once typing pauses', JSON.stringify({ ...hintNow, hintSaid }));
  // THE TYPING CARET STOPS (audit M-11, 2026-11-09; WCAG 2.2.2): it blinked for as long as the page was open.
  const caret = await wp.evaluate(() => {
    const s = getComputedStyle(document.querySelector('.walk-caret'));
    return { count: s.animationIterationCount, seconds: parseFloat(s.animationDuration), reduced: matchMedia('(prefers-reduced-motion: reduce)').matches };
  });
  // Reached only where motion is allowed: with reduced motion the caret has no animation at all, and anything would pass.
  ok(!caret.reduced && caret.seconds > 0 && caret.count !== 'infinite' && Number(caret.count) * caret.seconds <= 5,
    'the walkthrough\'s caret blinks for under five seconds, then stays still', JSON.stringify(caret));
  await wp.fill('#pc', '');
  await wp.evaluate(() => document.getElementById('pc').blur());
  }
  await wp.close();
}

// 1z. ANSWER FIRST (Bill, 2026-10-23, option B of the mock-ups). A plain visit opens on one real answer, labelled
// as an example: the address stays /, the live region says nothing, no engagement is counted, the box is empty
// and the coverage line stays. The visitor's own search replaces it; a link that asks for a place or for Find
// areas gets that instead; a campaign tag is still a plain visit; and a visitor who acts before the example
// arrives keeps what they did.
{
  exampleOn = true;
  const ep = await context.newPage();
  await ep.addInitScript(() => {
    window.__gc = [];
    window.goatcounter = { count: (v) => window.__gc.push(v.path) };
  });
  await ep.route('**/js/count.mjs', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));
  ep.on('pageerror', (e) => errors.push(String(e)));
  // The planes block hides itself when its files cannot be read, and says so in the console: a fault there is
  // still a failure here (home-engine.mjs, 2026-10-27 review).
  ep.on('console', (m) => { if (m.type() === 'error' && m.text().startsWith('Planes overhead hidden')) errors.push(m.text()); });
  const shown = () => ep.waitForFunction(() => !document.getElementById('ans-example')?.hidden, null, { timeout: 10000 }).then(() => true, () => false);
  const look = () => ep.evaluate(() => ({
    label: !document.getElementById('ans-example').hidden && document.getElementById('answer').classList.contains('is-open'),
    title: document.getElementById('ans-title').textContent,
    address: location.pathname + location.search,
    status: document.getElementById('status').textContent,
    covers: getComputedStyle(document.querySelector('.covers')).display !== 'none',
    box: document.getElementById('pc').value,
    counted: window.__gc.slice(),
  }));
  // OPTION C (review prototype, 2026-11-07): what the heading says, as a reader meets it, and whether the lead fits the
  // room the page kept for it (its min-height, or the question's height, whichever is taller).
  const headlineOf = () => ep.evaluate(() => {
    const h1 = document.querySelector('.panel h1');
    const q = h1?.querySelector('.h1-q');
    const a = h1?.querySelector('.h1-a');
    const shown = Boolean(a && !a.hidden);
    return {
      lead: shown ? a.textContent : null,
      question: q ? getComputedStyle(q).visibility : 'missing',
      h1s: document.querySelectorAll('h1').length,
      said: document.getElementById('lead-said')?.textContent ?? null,
      waiting: getComputedStyle(h1.querySelector('.h1-wait')).display !== 'none',
      fits: shown ? a.getBoundingClientRect().height <= Math.max(parseFloat(getComputedStyle(h1).minHeight) || 0, q.getBoundingClientRect().height) + 1 : null,
    };
  });

  // PLANES OVERHEAD (2026-10-26): the district files are a gitignored build (scripts/build_planes_overhead.py),
  // so they are stubbed here in their written shape: TW9 is listed and holds Kew; NW1 is not listed, so a
  // search there must fetch no file and show no block.
  const planesAsked = [];
  const PLANES = {
    'airports.json': {
      classes: ['westerly', 'easterly', 'mixed'], districts: ['M22', 'SW5', 'TW3', 'TW9'], bar_full: 400,
      definition: 'Overhead means more than halfway up the sky (48.5 degrees or more) and below 7,000 ft, the CAA\'s definition of an overflight (CAP 1498).',
      direction_rule: 'A day counts as one way when at least 80% of its flights used that way, otherwise as both ways.',
      // The builder's POSTCODES_RULE (2026-11-10), as it writes it: the fold sets it as a point, word for word.
      postcodes_rule: 'PO boxes and other postcodes for organisations that receive a lot of post are left out: they sit at a delivery office or a business, not at homes.',
      // London City as the real file counts it (2026-11-17): it is SW5 9HP's nearest airport on the map (16.4 km against
      // Heathrow's 16.8), and an airport we do not count there is named and keeps the planes out of the heading (Bill's
      // pick C). Manchester is left out on purpose: M22 5RX is where the stub holds an airport we do not count.
      airports: { LHR: { share_pct: { westerly: 56, easterly: 29, mixed: 15 }, months: ['202601', '202608'] },
        LCY: { share_pct: { westerly: 47, easterly: 35, mixed: 18 }, months: ['202601', '202608'] } },
      credits: ['Flight tracks: adsb.lol (ODbL 1.0)'],
    },
    'M22.json': { district: 'M22', postcodes: {}, none: ['M22 5RX'], approx: [], other: [] },
    'TW9.json': { district: 'TW9', postcodes: { 'TW9 3PZ': { LHR: [310, 4, 168] } }, none: [], approx: [], other: [] },
    'TW3.json': { district: 'TW3', postcodes: { 'TW3 3QL': { LHR: [[7, 339], 0, 3] } }, none: [], approx: [], other: [] },
    // SW5 9HP's real figures (2026-11-07): under the planes layer's first step on every kind of day.
    'SW5.json': { district: 'SW5', postcodes: { 'SW5 9HP': { LHR: [4, '<1', 3] } }, none: [], approx: [], other: [] },
  };
  const planesFailOnce = new Set(['TW3.json']);
  const planesRoute = (route) => {
    const name = new URL(route.request().url()).pathname.split('/').pop();
    planesAsked.push(name);
    if (planesFailOnce.delete(name)) return route.fulfill({ status: 503, body: 'try again' });
    return PLANES[name]
      ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(PLANES[name]) })
      : route.fulfill({ status: 404, body: 'not found' });
  };
  await ep.route('**/data/planes/*.json', planesRoute);
  // Option C: the heading leads with the planes only where the full map's planes layer would colour them, and says the
  // band it leaves blank from its first step, read from the layer's index (a gitignored build, so stubbed too, in its
  // written shape: scripts/build_planes_layer.py).
  const LAYER_STEPS = [{ step: 1, from: 10, to: 49, colour: '#dc8a4a' }, { step: 2, from: 50, to: 99, colour: '#c2622a' }, { step: 3, from: 100, to: 199, colour: '#9a4316' }, { step: 4, from: 200, to: null, colour: '#662809' }];
  const layerRoute = (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ steps: LAYER_STEPS }) });
  await ep.route('**/data/planes-layer/index.json', layerRoute);
  // Option C (Bill, 2026-11-07): what moved ABOVE the answer, from the browser's own layout-shift entries, whatever the input:
  // the pill, the heading, the lead, the tabs, the box, the promises. Only the answer may grow, with its status line (the
  // live region that says it is coming); the map and the bands below are its consequence, not the heading's. An init
  // script, so it watches from the first frame.
  const watchAbove = () => {
    window.__above = [];
    new PerformanceObserver((l) => {
      for (const x of l.getEntries()) {
        const moved = (x.sources || []).map((s) => (s.node?.nodeType === 1 ? s.node : s.node?.parentElement)).filter(Boolean)
          .filter((n) => n.closest('.panel') && !n.closest('#answer, #borough, #panel-find, .ans-skeleton, #want-country, #status'));
        if (moved.length) window.__above.push({ value: x.value, recent: x.hadRecentInput, what: moved.map((n) => n.id || n.className || n.tagName).join(' ') });
      }
    }).observe({ type: 'layout-shift', buffered: true });
  };
  await ep.addInitScript(watchAbove);
  // The heading's box and the search box's place, to the half pixel, and what the heading says.
  const headBox = (p) => p.evaluate(() => {
    const h1 = document.querySelector('.panel h1');
    const a = h1.querySelector('.h1-a');
    return {
      h1: Math.round(h1.getBoundingClientRect().height * 2) / 2,
      box: Math.round(document.getElementById('pc').getBoundingClientRect().top * 2) / 2,
      size: parseFloat(getComputedStyle(h1).fontSize),
      lead: a && !a.hidden ? a.textContent : null,
      waiting: getComputedStyle(h1.querySelector('.h1-wait')).display !== 'none',
      above: (window.__above || []).map((x) => x.value).reduce((t, v) => t + v, 0),
      moved: (window.__above || []).map((x) => x.what).join(' | '),
    };
  });
  const planesBlock = () => ep.evaluate(() => {
    const b = document.getElementById('ans-planes');
    return { hidden: b.hidden, head: b.querySelector('h3')?.textContent, rows: [...b.querySelectorAll('.planes-kind')].map((r) => r.textContent),
      link: document.querySelector('#ans-planes-notes .planes-how a')?.getAttribute('href'),
      more: [...b.querySelectorAll('.planes-more a')].map((a) => [a.textContent, a.getAttribute('href'), Math.round(a.getBoundingClientRect().height)]) };
  });
  // Where to go next (2026-11-02, Bill: "make the links clear and easy to navigate"): TW9's own page, and while
  // Heathrow's consultation is open, its pack, both from the tracked index the planes builder writes (served as is).
  // Read from that index, so the day after it closes this expects the page link alone instead of going red.
  const planesIndex = JSON.parse(await readFile(join(ROOT, 'data', 'planes-districts-by-council.json'), 'utf8'));
  const packOpen = Boolean(planesIndex.consultation) && new Date().toISOString().slice(0, 10) <= planesIndex.consultation.until;
  const wantMore = [['Every postcode in TW9, sector by sector', '/planes-overhead/tw9/'],
    ...(packOpen ? [[`For Heathrow's consultation, open until ${Number(planesIndex.consultation.until.slice(8))} December: the planes over each council`, planesIndex.consultation.hub]] : [])];

  // THE PAGE ARRIVES IN PLACE (Bill, 2026-11-04: "it doesn't look smooth"): the browser's own layout-shift score, on a phone,
  // where the example used to push the map down. Measured from the first frame; the example's lookups are held back a
  // moment so the frame is really seen. Good is under 0.1.
  {
    const held = await context.newPage();
    await held.setViewportSize({ width: 390, height: 844 });
    await held.addInitScript(() => {
      window.__cls = 0;
      new PerformanceObserver((l) => { for (const x of l.getEntries()) if (!x.hadRecentInput) window.__cls += x.value; }).observe({ type: 'layout-shift', buffered: true });
    });
    await held.addInitScript(watchAbove);
    await held.route((u) => u.pathname.endsWith('/v1/environment'), async (route) => { await new Promise((r) => setTimeout(r, 700)); return stubOffsite(route); });
    await held.route('**/data/planes/*.json', planesRoute);
    await held.route('**/data/planes-layer/index.json', layerRoute);
    await held.goto(BASE, { waitUntil: 'domcontentloaded' });
    const frame = await held.waitForFunction(() => getComputedStyle(document.querySelector('.ans-skeleton')).display === 'block', null, { timeout: 3000 }).then(() => true).catch(() => false);
    // Option C (Bill, 2026-11-07): the room kept under the question reads as loading, a skeleton line hidden from assistive
    // technology, and the question still names the heading.
    const loadingHead = await held.evaluate(() => {
      const w = document.querySelector('.panel h1 .h1-wait');
      const q = document.querySelector('.panel h1 .h1-q').getBoundingClientRect();
      const r = w.getBoundingClientRect();
      return { shown: getComputedStyle(w).display !== 'none' && getComputedStyle(w).visibility === 'visible' && r.height >= 8, hidden: w.getAttribute('aria-hidden') === 'true', clear: r.top >= q.bottom };
    });
    const loadingName = await held.getByRole('heading', { level: 1, name: 'How loud are the planes where you want to live?', exact: true }).count();
    ok(frame && loadingHead.shown && loadingHead.hidden && loadingHead.clear && loadingName === 1,
      'option C: while the example loads, the room under the question shows a skeleton line, under the question and out of the heading\'s name', JSON.stringify({ ...loadingHead, loadingName }));
    await held.waitForFunction(() => document.querySelectorAll('#ans-tiles .ans-tile:not(.is-waiting)').length >= 2, null, { timeout: 10000 }).catch(() => {});
    await held.waitForTimeout(800);
    const arrived = await held.evaluate(() => ({ cls: +window.__cls.toFixed(4), loading: document.querySelector('.panel').classList.contains('is-loading'), frameGone: getComputedStyle(document.querySelector('.ans-skeleton')).display === 'none',
      lead: (() => { const a = document.querySelector('.panel h1 .h1-a'); return a && !a.hidden ? a.textContent : null; })() }));
    ok(frame && arrived.cls < 0.02 && !arrived.loading && arrived.frameGone, 'on a phone the example arrives in its frame and the page does not move', JSON.stringify(arrived));
    // Option C: the heading changed in that same arrival, so the shift above includes it.
    ok(/^Example: \S/.test(arrived.lead || ''), 'option C: on a phone the example\'s lead takes the heading within that unmoving arrival', JSON.stringify(arrived));
    const landed = await headBox(held);
    ok(!landed.waiting && landed.lead !== null, 'option C: on a phone the skeleton line is gone once the lead lands', JSON.stringify(landed));
    // A SEARCH moves nothing above the answer either (Bill, 2026-11-07): from the press to the visitor's own lead, the
    // reply held back 700 ms so the wait is seen. Their lead has the example's size, fitted to the same room.
    await held.evaluate(() => { window.__above = []; });
    await held.fill('#pc', 'SW5 9HP');
    const before = await headBox(held);
    await held.press('#pc', 'Enter');
    const waited = await held.waitForFunction(() => getComputedStyle(document.querySelector('.panel h1 .h1-wait')).display !== 'none', null, { timeout: 2000 }).then(() => true).catch(() => false);
    await held.waitForFunction(() => document.getElementById('lead-said')?.textContent !== '', null, { timeout: 10000 }).catch(() => {});
    await held.waitForTimeout(400);
    const after = await headBox(held);
    ok(waited && after.lead === 'Fewer than 10 Heathrow planes a day pass over SW5 9HP' && !after.waiting && after.h1 === before.h1 && after.box === before.box
      && after.size === before.size && after.above === 0,
      'option C: on a phone a search keeps the heading\'s room and the box in place, the skeleton line while it waits, then the visitor\'s lead at the example\'s size',
      JSON.stringify({ waited, before, after }));
    // EACH YARDSTICK LINE FITS THE ROOM ITS FRAME KEPT (audit M-4, 2026-11-20). The whole-page shift above stays under 0.02
    // even when the tiles grow, so it could not see this: at 390 the short forms took three lines where the frame kept two,
    // and the tiles grew 16 px as the figures landed. Measured per line, at six phone widths, against the skeleton's own
    // lines in the same row width (the frame shown again for the measure, then put back). A page of its own: the resizes
    // and the frame shown again would count as shifts on `held`, and a search there has replaced the example's tiles.
    await held.close();
    const yp = await context.newPage();
    await yp.setViewportSize({ width: 390, height: 844 });
    await yp.route((u) => u.pathname.endsWith('/v1/environment'), stubOffsite);
    await yp.route('**/data/planes/*.json', planesRoute);
    await yp.route('**/data/planes-layer/index.json', layerRoute);
    await yp.goto(BASE, { waitUntil: 'domcontentloaded' });
    await yp.waitForFunction(() => document.querySelectorAll('#ans-tiles .ans-tile:not(.is-waiting) .ans-yard').length >= 3, null, { timeout: 10000 }).catch(() => {});
    const yards = [];
    for (const w of [320, 360, 375, 390, 412, 430]) {
      await yp.setViewportSize({ width: w, height: 844 });
      yards.push(await yp.evaluate((width) => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => {
        const rows = (sel) => [...document.querySelectorAll(`${sel} .ans-yard`)].map((y) => Math.round(y.getBoundingClientRect().height * 2) / 2);
        const real = rows('#ans-tiles');
        const realW = Math.round(document.getElementById('ans-tiles').getBoundingClientRect().width);
        const panel = document.querySelector('.panel');
        panel.classList.add('is-loading');
        const frame = rows('.ans-skeleton');
        const frameW = Math.round(document.querySelector('.ans-skeleton .ans-tiles').getBoundingClientRect().width);
        panel.classList.remove('is-loading');
        done({ width, realW, frameW, real, frame });
      }))), w));
    }
    ok(yards.every((y) => y.real.length === 3 && y.frame.length === 3 && y.realW === y.frameW && y.real.every((h, i) => h === y.frame[i])),
      'every yardstick line fits the two or three lines its frame kept, at 320, 360, 375, 390, 412 and 430 px (audit M-4)', JSON.stringify(yards));
    await yp.close();
  }
  // The point is held (Bill's yes, 2026-11-05): privacy s2b covers a search, not a lookup nobody asked for.
  const toPostcodes = [];
  const watch = (r) => { if (new URL(r.url()).hostname === 'api.postcodes.io') toPostcodes.push(r.url()); };
  ep.on('request', watch);
  await ep.goto(BASE, { waitUntil: 'domcontentloaded' });
  await shown();
  await ep.waitForLoadState('load');
  // The walkthrough below the map starts as it nears the screen, so it is reached, and nothing it does may reach out either.
  await ep.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await ep.waitForTimeout(800);
  await ep.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  ep.off('request', watch);
  ok(toPostcodes.length === 0, 'answer first: arriving asks postcodes.io nothing, the example and the walkthrough alike', toPostcodes.join(' '));
  const first = await look();
  ok(first.label && first.title === 'Example: TW9 3PZ, Kew' && first.address === '/' && first.status === '' && first.covers && first.box === '' && first.counted.length === 0,
    'answer first: a plain visit opens on the TW9 3PZ answer, labelled as an example, with the address, the live region, the box and the counts untouched and the coverage line kept',
    JSON.stringify(first));
  await ep.waitForFunction(() => !document.getElementById('ans-planes').hidden, null, { timeout: 5000 }).catch(() => {});
  // THE EXAMPLE, COMPACT (front-page-v3 step 2): three tiles written from the answer, the rest one press away, and the
  // question stays the page's. Asked of the browser: what is on screen, never the class that should put it there.
  await ep.waitForFunction(() => document.querySelectorAll('#ans-tiles .ans-tile').length === 3, null, { timeout: 5000 }).catch(() => {});
  const compact = await ep.evaluate(() => ({
    tiles: [...document.querySelectorAll('#ans-tiles .ans-tile')].map((t) => t.textContent),
    rows: getComputedStyle(document.getElementById('ans-rows')).display,
    h1: parseFloat(getComputedStyle(document.querySelector('.panel h1')).fontSize),
    lead: getComputedStyle(document.querySelector('.panel .lead')).display,
    promises: getComputedStyle(document.querySelector('.promises')).display,
  }));
  ok(compact.tiles.length === 3 && /^[\d.]+ dBaircraft noise/.test(compact.tiles[0]) && /µg\/m³NO₂ in the air/.test(compact.tiles[1])
    && compact.tiles[2].startsWith('310planes a day, flying west') && compact.rows === 'none' && compact.h1 > 30 && compact.lead !== 'none' && compact.promises !== 'none',
    'the example opens compact: three tiles from the answer, the rest folded, the question and the promises still there', JSON.stringify(compact));
  // EACH TILE'S YARDSTICK (Bill's pick A, 2026-11-13): what is on screen, its line read as a visitor sees it (innerText
  // skips the form the tiles' width hides), the verdict in words and bold, never the colour alone.
  const yards = await ep.evaluate(() => [...document.querySelectorAll('#ans-tiles .ans-tile')].map((t) => {
    const y = t.querySelector('.ans-yard');
    return y ? { text: y.innerText.trim(), bold: Number(getComputedStyle(y).fontWeight) >= 600 } : null;
  }));
  ok(yards.length === 3 && yards[0]?.text === 'Over the WHO guideline of 45' && yards[0].bold
    && yards[1]?.text === 'WHO guideline: 10' && !yards[1].bold && /^Heathrow flew west on \d+% of days$/.test(yards[2]?.text || ''),
    "each tile says its yardstick: aircraft over the WHO guideline (bold, in words), the air's guideline as context, how often Heathrow flew west", JSON.stringify(yards));
  // OPTION C: the example's heading is its lead finding, written from the answer (its planes here), labelled as the example
  // and said to nobody; the question keeps its place unseen, out of the heading's name, and the lead fits the room kept.
  const kewHead = await headlineOf();
  const kewNamed = await ep.getByRole('heading', { level: 1, name: /^Example: On most days, about 310 Heathrow planes a day pass over TW9 3PZ$/i }).count();
  ok(kewHead.lead === 'Example: On most days, about 310 Heathrow planes a day pass over TW9 3PZ' && kewNamed === 1 && kewHead.question === 'hidden'
    && kewHead.h1s === 1 && kewHead.said === '' && kewHead.fits === true,
    'option C: the example\'s heading is its planes, from the answer, labelled as the example, unannounced, inside its room', JSON.stringify({ ...kewHead, kewNamed }));
  await ep.click('#ans-more');
  const opened = await ep.evaluate(() => ({
    rows: getComputedStyle(document.getElementById('ans-rows')).display,
    label: document.getElementById('ans-more').textContent,
    expanded: document.getElementById('ans-more').getAttribute('aria-expanded'),
    counted: window.__gc.slice(),
  }));
  ok(opened.rows !== 'none' && opened.label === 'Hide the full example' && opened.expanded === 'true' && opened.counted.includes('event/front-example'),
    'Show the full example opens the whole answer in place, says so, and counts once', JSON.stringify(opened));
  const kew = await planesBlock();
  ok(!kew.hidden && kew.head === 'Planes overhead'
    && JSON.stringify(kew.rows) === JSON.stringify(['310 a dayFlying west56% of days', '168 a dayBoth ways15% of days', '4 a dayFlying east29% of days'])
    && kew.link === '/how-it-works/#planes-overhead',
    'planes overhead: the example\'s answer shows Heathrow west, both ways and east from its district file, as three tiles', JSON.stringify(kew));
  // The planes fold, less text (2026-11-11, Bill: "still text heavy"): the chart in the air chart's style, the overhead rule
  // beside a drawing of it, three points, one sources line. Everything it says is read here from the files, independently.
  await ep.evaluate(() => document.querySelectorAll('.ans-fold').forEach((d) => { d.open = true; }));
  // What the page was served (the stubs above), so the check compares like with like and needs no gitignored build.
  const info = PLANES['airports.json'];
  const layerSteps = LAYER_STEPS;
  const folds = await ep.evaluate(() => {
    const n = document.getElementById('ans-planes-notes');
    const svg = n.querySelector('svg[data-planes-chart]');
    const words = [...n.querySelectorAll('p, li')].map((x) => x.textContent).join(' ').split(/\s+/).filter(Boolean).length;
    return {
      caption: n.querySelector('.planes-fig figcaption')?.textContent,
      kinds: [...(svg?.querySelectorAll('g[data-kind]') || [])].map((g) => [g.dataset.kind, g.dataset.value, g.querySelectorAll('text')[1]?.textContent, g.querySelector('circle[data-mark]')?.getAttribute('fill')]),
      bands: [...(svg?.querySelectorAll('rect[data-band]') || [])].map((r) => [Number(r.dataset.band), r.getAttribute('fill')]),
      max: Number(svg?.dataset.max),
      cone: n.querySelector('.planes-over .cone-fill')?.getAttribute('d') || '',
      coneHidden: n.querySelector('.planes-cone')?.getAttribute('aria-hidden'),
      over: n.querySelector('.planes-over p')?.textContent,
      points: [...n.querySelectorAll('.fold-keys li span')].map((x) => x.textContent),
      src: n.querySelector('.fold-src')?.textContent,
      srcLinks: [...n.querySelectorAll('.fold-src a')].map((a) => a.getAttribute('href')),
      words,
      oldBits: n.querySelectorAll('.planes-days, .planes-days-bar').length,
      says: document.querySelectorAll('#ans-say .say-links a').length,
    };
  });
  const colourFor = (v) => layerSteps.filter((st) => v >= st.from).sort((a, b) => a.from - b.from).at(-1)?.colour;
  ok(folds.caption === 'Planes overhead a day, from Heathrow'
    && JSON.stringify(folds.kinds.map((k) => k.slice(0, 3))) === JSON.stringify([['westerly', '310', '56% of days'], ['mixed', '168', '15% of days'], ['easterly', '4', '29% of days']])
    && folds.kinds.every(([, v, , fill]) => fill === (colourFor(Number(v)) || '#9a9893'))
    && JSON.stringify(folds.bands) === JSON.stringify(layerSteps.filter((st) => st.from < folds.max).map((st) => [st.from, st.colour]))
    && folds.max >= 310 && folds.oldBits === 0,
    "the planes fold charts each kind of day with its share, coloured and banded as the full map's planes layer, from its index.json", JSON.stringify(folds));
  const [, ax, ay] = /L([\d.]+) ([\d.]+)/.exec(folds.cone) || [];
  const coneAngle = Math.atan2(62 - Number(ay), 60 - Number(ax)) * 180 / Math.PI;
  ok(folds.over === info.definition && Math.abs(coneAngle - Number(/([\d.]+) degrees/.exec(info.definition)[1])) < 0.2 && folds.coneHidden === 'true',
    "the overhead rule sits word for word beside a drawing whose angle is the rule's own", `${folds.over} | ${coneAngle.toFixed(2)}`);
  ok(JSON.stringify(folds.points) === JSON.stringify([info.direction_rule, "Counted from community flight tracking, checked against the CAA's monthly totals for Heathrow.", info.postcodes_rule]),
    'the day rule, the CAA check and the PO-box rule are three points, each word for word as How it works says it', JSON.stringify(folds.points));
  ok(folds.src?.startsWith(info.credits[0]) && JSON.stringify(folds.srcLinks) === JSON.stringify(['/how-it-works/#planes-overhead', '/how-it-works/#credits']),
    "the flight tracks' credit stays beside the figures (ODbL), every other source one link away", `${folds.src} ${JSON.stringify(folds.srcLinks)}`);
  ok(folds.words <= 100, 'the planes fold says it in at most 100 words (it ran to about 160)', String(folds.words));
  await ep.waitForTimeout(100);
  const foldCounts = await ep.evaluate(() => window.__gc.slice());
  ok(['planes', 'air', 'say', 'wrong'].every((f) => foldCounts.includes(`event/front-fold-${f}`)) && foldCounts.every((c) => /^event\/front-[a-z-]+$/.test(c)),
    'each fold opened is counted by its name, and nothing counted holds a postcode', JSON.stringify(foldCounts));
  await ep.evaluate(() => document.querySelectorAll('.ans-fold').forEach((d) => { d.open = false; }));
  ok(JSON.stringify(kew.more.map(([t, h]) => [t, h])) === JSON.stringify(wantMore) && kew.more.every(([, , h]) => h >= 24),
    'planes overhead links on: TW9\'s own page and, while it is open, Heathrow\'s consultation pack, each a 24 px+ target', JSON.stringify({ more: kew.more, wantMore }));
  // ...and no figure is cut off on a phone, the longest kinds included: a range on a cone's edge and "under 1" (the
  // preview of 26 Oct showed "1 to 316 a" and "under 1 a d" in the 84 px column phones give the rows above).
  await ep.setViewportSize({ width: 390, height: 844 });
  const clipped = await ep.evaluate(async () => {
    const { planesModel, planesNodes } = await import('/js/planes.mjs');
    const info = { classes: ['westerly', 'easterly', 'mixed'], bar_full: 400, definition: 'd', direction_rule: 'r', credits: [],
      airports: { LHR: { share_pct: { westerly: 56, easterly: 29, mixed: 15 }, months: ['202601', '202608'] } } };
    const file = { postcodes: { 'TW3 3QL': { LHR: [[1, 316], '<1', ['<1', 191]] } }, none: [], approx: [], other: [] };
    const box = document.getElementById('ans-planes'), card = document.getElementById('answer').getBoundingClientRect();
    box.replaceChildren(...planesNodes(planesModel(file, info, 'TW3 3QL', { LHR: 'Heathrow' })));
    box.hidden = false;
    return [...box.querySelectorAll('.planes-kind b')].filter((v) => v.scrollWidth > v.clientWidth + 1 || v.getBoundingClientRect().right > card.right + 1)
      .map((v) => v.textContent);
  });
  ok(clipped.length === 0, 'planes overhead: no figure is cut off on a phone, "1 to 316 a day" and "under 1 to 191 a day" included', clipped.join(' | '));
  // Every fold open on a phone, nothing past the screen (2026-11-11): the folds' sources lines keep short links whole, and a
  // rule that kept every link whole made the air fold's Breathe London credit, one long sentence, run to 472 px.
  const wide = await ep.evaluate(() => {
    document.querySelectorAll('.ans-fold').forEach((d) => { d.open = true; });
    const w = document.documentElement.clientWidth;
    return { page: document.documentElement.scrollWidth - w,
      over: [...document.querySelectorAll('#answer *')].filter((e) => e.getBoundingClientRect().right > w + 1).map((e) => `${e.tagName.toLowerCase()}.${e.getAttribute('class') || ''}`).slice(0, 5) };
  });
  ok(wide.page <= 0 && wide.over.length === 0, 'on a phone, with every fold open, nothing in the answer runs past the screen (the long air credit wraps)', JSON.stringify(wide));
  await ep.setViewportSize({ width: 1366, height: 820 });

  // THE DEVELOPERS BAND (Bill's pick C, 2026-11-04): on arriving, the request types itself and its answer's figures land as
  // tiles, once. What is shown must be what was answered, so all of it is read against the example's own lookup.
  // Every painted frame of a run, asked of the page: which number is lit, which card is lit, how many cards show their
  // figure, and how tall the request is. Bill: the three must move as one, and the box must not move at all.
  const watchLit = () => ep.evaluate(() => {
    window.__litStop = true;
    window.__lit = [];
    const lit = (all) => [...all].findIndex((n) => n.classList.contains('is-lit'));
    requestAnimationFrame(() => {
      window.__litStop = false;
      const tick = () => {
        const pre = document.querySelector('section.dev [role="tabpanel"]:not([hidden]) pre');
        window.__lit.push({
          n: lit(document.querySelectorAll('.dev-n')),
          t: lit(document.querySelectorAll('#dev-tiles .ans-tile')),
          shown: document.querySelectorAll('#dev-tiles .ans-tile b:not(.is-empty)').length,
          h: Math.round(pre.getBoundingClientRect().height * 10) / 10,
          run: document.getElementById('dev-run').classList.contains('is-waiting'),
        });
        if (!window.__litStop) requestAnimationFrame(tick);
      };
      tick();
    });
  });
  const runEnded = () => ep.waitForFunction(() => !document.getElementById('dev-run').classList.contains('is-waiting'), null, { timeout: 9000 }).catch(() => {});
  const litFrames = () => ep.evaluate(() => { window.__litStop = true; return window.__lit.filter((f) => f.run); });
  const inStep = (frames, count) => frames.every((f) => f.n === f.t) && new Set(frames.map((f) => f.n).filter((n) => n >= 0)).size === count
    && frames.filter((f) => f.n >= 0).every((f) => f.shown === f.n + 1) && new Set(frames.map((f) => f.h)).size === 1;
  const report = (frames) => JSON.stringify({ frames: frames.length, split: frames.filter((f) => f.n !== f.t).length, early: frames.filter((f) => f.n >= 0 && f.shown !== f.n + 1).length, heights: [...new Set(frames.map((f) => f.h))] });
  const litStarted = () => ep.waitForSelector('.dev-n.is-lit', { state: 'attached', timeout: 8000 }).then(() => true).catch(() => false);
  const litStarted1500 = () => ep.waitForSelector('.dev-n.is-lit', { state: 'attached', timeout: 1500 }).then(() => true).catch(() => false);
  await watchLit();
  await ep.locator('section.dev .code').scrollIntoViewIfNeeded();
  const flew = await litStarted();
  const midRun = await ep.evaluate(() => document.getElementById('dev-env').textContent);
  await runEnded();
  const curlFrames = await litFrames();
  const band = await ep.evaluate(async () => {
    const { exampleAnswer } = await import('/js/home-engine.mjs');
    const ex = await exampleAnswer();
    return {
      hidden: document.getElementById('dev-run').hidden,
      json: document.getElementById('dev-res').textContent,
      tiles: [...document.querySelectorAll('#dev-tiles .ans-tile b')].map((b) => b.textContent),
      numbers: [...document.querySelectorAll('.dev-n')].map((n) => n.textContent),
      empty: document.querySelectorAll('#dev-tiles .is-empty').length,
      request: document.getElementById('dev-env').textContent,
      python: document.getElementById('dev-env-py').textContent,
      replay: !document.getElementById('dev-replay').hidden,
      lat: ex.geo.latitude, lon: ex.geo.longitude, env: ex.env.environment,
    };
  });
  const said = JSON.parse(band.json);
  ok(flew && !band.hidden && band.empty === 0 && band.tiles.length >= 2 && band.replay
    && Object.entries(said.environment).every(([k, v]) => band.env[k] === v),
    'the developers band plays once and ends on the example\'s own figures, every one read from the answer', JSON.stringify({ flew, tiles: band.tiles, said }));
  ok(band.request.includes(`lat=${band.lat}&lon=${band.lon}`) && band.python.includes(`'lat': ${band.lat}, 'lon': ${band.lon}`) && midRun === band.request,
    'the request on show is the one that was answered, and its text is whole even while it types (Copy)', JSON.stringify({ request: band.request.slice(-40), midRun: midRun.slice(-40) }));
  ok(band.numbers.length === band.tiles.length && band.numbers.every((n, i) => band.tiles[i].startsWith(n)) && inStep(curlFrames, band.tiles.length),
    'curl: each number, its own card and the card\'s figure arrive in one frame, in turn, and the request box never moves', report(curlFrames));
  for (const [tab, word] of [['py', 'Python'], ['js', 'JavaScript']]) {
    await watchLit();
    await ep.click(`#code-tab-${tab}`);
    const replayed = await litStarted();
    await runEnded();
    const frames = await litFrames();
    ok(replayed && inStep(frames, band.tiles.length), `${word}: changing language plays it again, in step, with the box still`, report(frames));
  }
  await ep.click('#code-tab-curl');
  await runEnded();
  // A phone wraps the URL over more lines, which is where the box used to jump.
  await ep.setViewportSize({ width: 390, height: 844 });
  await ep.locator('section.dev .code').scrollIntoViewIfNeeded();
  await watchLit();
  await ep.click('#dev-replay');
  await litStarted();
  await runEnded();
  const phoneFrames = await litFrames();
  ok(inStep(phoneFrames, band.tiles.length), 'curl on a phone: the same, the request box still at 390 wide', report(phoneFrames));
  await ep.setViewportSize({ width: 1366, height: 820 });
  // With reduced motion nothing moves and nothing is missing.
  await ep.emulateMedia({ reducedMotion: 'reduce' });
  await ep.goto(BASE, { waitUntil: 'domcontentloaded' });
  await shown();
  await ep.locator('section.dev .code').scrollIntoViewIfNeeded();
  await ep.waitForFunction(() => document.getElementById('dev-run')?.hidden === false, null, { timeout: 8000 }).catch(() => {});
  const movedAnyway = await ep.waitForSelector('.dev-n.is-lit', { state: 'attached', timeout: 1500 }).then(() => true).catch(() => false);
  const calm = await ep.evaluate(() => ({ tiles: document.querySelectorAll('#dev-tiles .ans-tile b:not(.is-empty)').length, play: document.getElementById('dev-replay').textContent, shown: !document.getElementById('dev-replay').hidden }));
  ok(!movedAnyway && calm.tiles >= 2 && calm.shown && calm.play === 'Play', 'with reduced motion the band shows everything at once, unplayed, and offers Play', JSON.stringify({ movedAnyway, calm }));
  // Bill's PC has Windows animations off, so this is the only way he sees it: a press is a request, whatever the setting.
  await ep.click('#code-tab-py');
  const tabStill = await litStarted1500();
  await ep.click('#dev-replay');
  const pressed = await litStarted();
  await runEnded();
  ok(!tabStill && pressed, 'with reduced motion a language change moves nothing, and pressing Play plays it', JSON.stringify({ tabStill, pressed }));
  await ep.locator('#walk-tab-3').evaluate((t) => t.click());
  await ep.waitForTimeout(150);
  const playCounts = await ep.evaluate(() => window.__gc.slice());
  ok(playCounts.includes('event/front-dev-play') && playCounts.includes('event/front-walk-3') && !playCounts.some((c) => /front-walk-1$/.test(c)),
    'Play and a walkthrough step are counted, and the step the page opens on is not', JSON.stringify(playCounts));
  await ep.click('#code-tab-curl');
  await ep.emulateMedia({ reducedMotion: null });
  await ep.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));

  await ep.fill('#pc', 'NW1 7PJ');
  // Option C on a wide screen (Bill, 2026-11-07): the search moves nothing above the answer, and the visitor's lead has the
  // example's size, fitted to the same room.
  await ep.evaluate(() => { window.__above = []; });
  const ownBefore = await headBox(ep);
  await ep.press('#pc', 'Enter');
  await ep.waitForFunction(() => document.getElementById('ans-title').textContent === 'NW1 7PJ', null, { timeout: 10000 }).catch(() => {});
  const own = await look();
  ok(own.title === 'NW1 7PJ' && !own.label && own.address.includes('postcode=NW1'),
    'answer first: the visitor\'s own search replaces the example, and is theirs (in the address, no example label)', JSON.stringify(own));
  ok(await ep.locator('#ans-tiles').isHidden() && await ep.locator('#ans-show').isHidden() && (await ep.locator('#answer .rows').isVisible()),
    'a visitor\'s own search has no tiles and no "full example": the answer is whole');
  await ep.waitForFunction(() => document.getElementById('lead-said')?.textContent !== '', null, { timeout: 5000 }).catch(() => {});
  const ownHead = await headlineOf();
  ok(ownHead.lead === 'Road noise at NW1 7PJ is over the WHO guideline' && ownHead.said === 'Road noise at NW1 7PJ is over the WHO guideline.' && ownHead.question === 'hidden',
    'option C: a visitor\'s own answer leads its heading (no aircraft figure here, so road noise), no "Example", said politely', JSON.stringify(ownHead));
  const ownAfter = await headBox(ep);
  ok(ownAfter.lead === ownHead.lead && ownAfter.h1 === ownBefore.h1 && ownAfter.box === ownBefore.box && ownAfter.size === ownBefore.size && ownAfter.size > 30
    && ownAfter.above === 0 && !ownAfter.waiting && ownHead.fits === true,
    'option C: on a wide screen a search keeps the heading\'s room and the box in place, and the visitor\'s lead has the example\'s size',
    JSON.stringify({ ownBefore, ownAfter }));
  // A card takes the example's place: the question steps aside for it, and a reader scrolled down the column is
  // brought back to it, because the card is shorter than the answer it replaces.
  await ep.evaluate(() => window.scrollTo({ top: 500, behavior: 'instant' }));
  await ep.locator('#map .boro[aria-label^="Camden"]').click();
  await ep.waitForSelector('#borough.is-open', { timeout: 5000 });
  await ep.waitForFunction(() => { const r = document.getElementById('borough').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; }, null, { timeout: 4000 }).catch(() => {});
  const carded = await ep.evaluate(() => {
    const r = document.getElementById('borough').getBoundingClientRect();
    return { top: Math.round(r.top), h1: parseFloat(getComputedStyle(document.querySelector('.panel h1')).fontSize), example: document.querySelector('.panel').classList.contains('is-example') };
  });
  ok(carded.top >= 0 && carded.top < 820 && carded.h1 <= 22 && !carded.example, 'a card opened from the map, after scrolling, is on screen and the question has stepped aside', JSON.stringify(carded));
  const cardHead = await headlineOf();
  ok(cardHead.lead === null && cardHead.question === 'visible', 'option C: a card gives the heading back to the question', JSON.stringify(cardHead));
  await ep.evaluate(() => { document.getElementById('borough-close')?.click(); window.scrollTo({ top: 0, behavior: 'instant' }); });
  await ep.waitForTimeout(500);
  const nw1 = await planesBlock();
  ok(nw1.hidden && !planesAsked.includes('NW1.json'),
    'planes overhead: a district airports.json does not list fetches no file and shows no block (never a guess)', JSON.stringify({ nw1, planesAsked }));

  // A FAILED fetch is retried on the next search, never kept (2026-10-27 review): one blip used to hide the block
  // for the rest of the visit. TW3's file answers 503 once: hidden, then the same search again fetches and shows it.
  await ep.fill('#pc', 'TW3 3QL');
  await ep.press('#pc', 'Enter');
  await ep.waitForFunction(() => document.getElementById('ans-title').textContent === 'TW3 3QL', null, { timeout: 10000 }).catch(() => {});
  await ep.waitForTimeout(500);
  const blip = { ...(await planesBlock()), seen: await look() };
  await ep.fill('#pc', 'TW3 3QL');
  await ep.press('#pc', 'Enter');
  await ep.waitForFunction(() => !document.getElementById('ans-planes').hidden, null, { timeout: 10000 }).catch(() => {});
  const retried = await planesBlock();
  ok(blip.seen.title === 'TW3 3QL' && blip.hidden && !retried.hidden && retried.rows.length === 3
    && planesAsked.filter((n) => n === 'TW3.json').length === 2,
    'planes overhead: a district file that fails once is fetched again on the next search, not kept as nothing', JSON.stringify({ blip, retried, planesAsked }));
  const edgeHead = await headlineOf();
  ok(edgeHead.lead === 'Aircraft noise at TW3 3QL is over the WHO guideline' && edgeHead.question === 'hidden',
    'option C: a range is never the heading: on a flight path\'s edge it leads with DEFRA\'s aircraft noise', JSON.stringify(edgeHead));
  // Bill's pick C (2026-11-17): where the airport the Nearby list names is one we do not count, the planes box names it
  // first, with the Nearby row's OWN distance (the two read one rule), and the heading never leads with the planes. The
  // stub counts Heathrow and London City only, so Manchester is one we do not count HERE (the real file counts it).
  await ep.fill('#pc', 'M22 5RX');
  await ep.press('#pc', 'Enter');
  await ep.waitForFunction(() => document.getElementById('ans-title').textContent === 'M22 5RX' && !document.getElementById('ans-planes').hidden, null, { timeout: 10000 }).catch(() => {});
  await ep.waitForTimeout(500);
  const notCounted = await ep.evaluate(() => {
    const warn = document.querySelector('#ans-planes .planes-warn');
    const row = [...document.querySelectorAll('#ans-routes .fact')].find((f) => f.querySelector('.k')?.textContent === 'Airport');
    return { strong: warn?.querySelector('strong')?.textContent ?? null, boxes: document.querySelectorAll('#ans-planes .planes-warn').length, airport: row?.querySelector('.k + span')?.textContent ?? null };
  });
  const nearbyKm = /^Manchester, ([\d.]+ km) to the /.exec(notCounted.airport || '')?.[1];
  const notCountedHead = await headlineOf();
  ok(Boolean(nearbyKm) && notCounted.strong === `Manchester, ${nearbyKm} away, is not one of the two airports we count.` && notCounted.boxes === 1
    && !/planes/i.test(notCountedHead.lead || ''),
    'planes overhead: an airport we do not count is named first in the box, with the Nearby row\'s own distance, and never headlined (Bill\'s pick C)',
    JSON.stringify({ notCounted, notCountedHead }));
  // Outside our city regions there is nothing true to lead with: the question comes back, and nothing is said.
  await ep.fill('#pc', 'EX1 1HS');
  await ep.press('#pc', 'Enter');
  await ep.waitForFunction(() => document.getElementById('ans-title').textContent === 'EX1 1HS', null, { timeout: 10000 }).catch(() => {});
  await ep.waitForTimeout(500);
  const outHead = await headlineOf();
  ok(outHead.lead === null && outHead.question === 'visible' && outHead.said === '' && !outHead.waiting,
    'option C: outside our city regions the heading keeps the question, says nothing, and its skeleton line is gone', JSON.stringify(outHead));

  for (const [url, why] of [[`${BASE}?city=teesside`, 'a link to a city'], [`${BASE}#find`, 'a link to Find areas'], [`${BASE}?postcode=NW1+7PJ`, 'a link to a postcode']]) {
    await ep.goto(url, { waitUntil: 'domcontentloaded' });
    await ep.waitForSelector('#map .boro', { timeout: 20000 });
    await ep.waitForTimeout(1500);
    ok(!(await look()).label, `answer first: ${why} gets what it asked for, not the example`, JSON.stringify(await look()));
  }

  await ep.goto(`${BASE}?utm_source=reddit`, { waitUntil: 'domcontentloaded' });
  ok(await shown(), 'answer first: a campaign tag is still a plain visit, so it gets the example', JSON.stringify(await look()));

  // The example's lookup held back 1.5 s, and the visitor opens the map first: their action stands.
  await ep.route((u) => u.pathname.endsWith('/v1/environment'), async (route) => { await new Promise((r) => setTimeout(r, 1500)); return stubOffsite(route); });
  await ep.goto(BASE, { waitUntil: 'domcontentloaded' });
  await ep.waitForSelector('#map .boro', { timeout: 20000 });
  await pickCity(ep, 'manchester');
  await ep.waitForTimeout(3000);
  const yielded = await look();
  ok(!yielded.label && yielded.counted.includes('event/front-city'), 'answer first: a visitor who acts before the example arrives keeps what they did', JSON.stringify(yielded));

  // A SEARCH SENT BEFORE THE PAGE IS READY (2026-11-08): the map's own data held back 2.5 s, and the visitor searches at
  // once. A postcode said "Could not reach the data just now" (cityOf() read the councils before they came) and a place
  // name fell through to "not found"; and the example, starting after, cleared what was on its way. Now the search is
  // held, said to be heard, and run once the map is drawn, and the example never steps in.
  const holdMap = async (route) => { await new Promise((r) => setTimeout(r, 2500)); await route.continue(); };
  await ep.route('**/data/borough-extra.json', holdMap);
  for (const [text, arrived, what] of [
    ['NW1 7PJ', () => document.getElementById('answer').classList.contains('is-open') && document.getElementById('ans-title').textContent === 'NW1 7PJ', 'a postcode'],
    ['Camden', () => document.querySelector('#borough.is-open h2')?.textContent === 'Camden', 'a council area'],
  ]) {
    await ep.goto(BASE, { waitUntil: 'domcontentloaded' });
    await ep.fill('#pc', text);
    await ep.press('#pc', 'Enter');
    const heard = await ep.evaluate(() => ({ status: document.getElementById('status').textContent, drawn: document.querySelectorAll('#map .boro').length }));
    const came = await ep.waitForFunction(arrived, null, { timeout: 15000 }).then(() => true, () => false);
    // The example's time to step in, were it going to: it starts as soon as the map is drawn.
    await ep.waitForTimeout(2000);
    const after = { ...(await look()), stillThere: await ep.evaluate(arrived), answerOpen: await ep.evaluate(() => document.getElementById('answer').classList.contains('is-open')) };
    ok(heard.drawn === 0 && heard.status === 'Looking it up...' && came && after.stillThere && !after.label && !/Could not reach|not found/.test(after.status),
      `a visitor who searches ${what} before the map has loaded is told it was heard, then gets their answer, and the example never replaces it`, JSON.stringify({ heard, came, after }));
  }
  await ep.unroute('**/data/borough-extra.json', holdMap);

  // IF THE MAP'S DATA NEVER COMES (audit M-2, 2026-11-09): load() failed, `booted` never came, and a held search said
  // "Looking it up..." for ever, as did every press after. Now the page says the data did not load: at once for the
  // search it held, and on every press after.
  const failMap = async (route) => { await new Promise((r) => setTimeout(r, 1500)); await route.abort(); };
  await ep.route('**/data/borough-extra.json', failMap);
  await ep.goto(BASE, { waitUntil: 'domcontentloaded' });
  await ep.fill('#pc', 'NW1 7PJ');
  await ep.press('#pc', 'Enter');
  const heldWhile = await ep.evaluate(() => document.getElementById('status').textContent);
  const toldHeld = await ep.waitForFunction(() => /did not load/.test(document.getElementById('status').textContent), null, { timeout: 8000 })
    .then(() => true, () => false);
  await ep.evaluate(() => { document.getElementById('status').textContent = ''; });
  await ep.fill('#pc', 'Camden');
  await ep.press('#pc', 'Enter');
  await ep.waitForTimeout(300);
  const later = await ep.evaluate(() => document.getElementById('status').textContent);
  ok(heldWhile === 'Looking it up...' && toldHeld && /did not load/.test(later),
    'a search sent while the map\'s data fails to load is told so, and so is every press after (audit M-2)', JSON.stringify({ heldWhile, toldHeld, later }));
  await ep.unroute('**/data/borough-extra.json', failMap);
  await ep.close();
  exampleOn = false;
}

// 19. Every file this run fetched is one a Makefile target uploads. Served through those same rules above, an
// unrouted path is one the deployed site would not have: on 2026-10-03 four data files the engine reads had no
// upload line (the map carries their contents inline), and the page would have opened on "The map could not load".
ok(fetched.has('/js/home-engine.mjs') && fetched.has('/js/street_report.mjs') && fetched.has('/data/london-boroughs.json') && rules.length >= 20, 'the upload check saw the pages\' files and the Makefile\'s upload lines', `${fetched.size} files fetched, ${rules.length} upload rules`);
ok(unrouted.size === 0, `every one of the ${fetched.size} files the pages fetched is one a Makefile target uploads`, [...unrouted].sort().join(', '));

ok(errors.length === 0, 'no page errors', errors.join(' | '));
await browser.close();
server.close();

console.log(`\n${failures.length ? 'FAIL' : 'PASS'}: ${checks - failures.length} of ${checks} checks`);
for (const f of failures) console.log(`  - ${f}`);
process.exit(failures.length ? 1 : 0);
