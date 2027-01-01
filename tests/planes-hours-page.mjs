/**
 * The viewing-time picker on the two pages that carry it (2026-12-31): the front page's answer and the full map's planes
 * tile. The hour files are a gitignored build, so this test answers them itself, for places whose real day figures the
 * planes files hold; words and bars are held apart from a browser in tests/planes-hours.mjs.
 *
 * Held, at 390 and 1366 px: a search shows the picker on 11am; a pick changes the sentence, the bars and every other
 * airport's picker, sends nothing, puts nothing in the address and stores nothing; it is counted once, by name, never the
 * hour; the next search keeps the hour; a place, a district or a file with no hours shows the answer without a picker;
 * the control is a real one: labelled, 44 px, 16 px type, keyboard; nothing passes the edge of a 320 px screen; contrast
 * themes keep the picked bar apart; a late file never lands in a newer answer.
 */
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stubLiveApi } from './stub-live-api.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
if (!existsSync(join(ROOT, 'data', 'planes', 'TW9.json'))) {
  console.log('INCONCLUSIVE: data/planes/ is not built on this machine (scripts/build_planes_overhead.py --write)');
  process.exit(0); // unrunnable is not failed, never a pass: preflight reads the word and names the gate
}
const PORT = 8786;
const TYPES = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript', '.js': 'text/javascript', '.json': 'application/json', '.geojson': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = createServer(async (q, s) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  p = p === '/' ? '/home/index.html' : p === '/map/' ? '/index.html' : p.endsWith('/') ? `${p}index.html` : p;
  const file = normalize(join(ROOT, p));
  try {
    if (!file.startsWith(normalize(ROOT))) throw new Error('outside');
    const body = await readFile(file);
    s.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
    s.end(body);
  } catch { s.writeHead(404); s.end('no'); }
});
await new Promise((r) => { server.listen(PORT, '127.0.0.1', r); });
const BASE = `http://127.0.0.1:${PORT}`;

let failed = 0;
const ok = (good, what, saw = '') => { if (!good) failed += 1; console.log(`${good ? 'ok  ' : 'FAIL'}  ${what}${good ? '' : `\n      saw: ${typeof saw === 'string' ? saw : JSON.stringify(saw)}`}`); };

// ---- the hour files, answered here ----
const by = (at) => Array.from({ length: 17 }, (_, i) => at[i + 6] ?? 0);
const PARTED = { westerly: [[78, by({ 6: 27, 7: 30, 9: 36, 11: 37, 14: 33 }), 6, 'before'], [94, by({ 6: 11, 15: 38, 17: 37, 19: 40, 22: 19 }), 5, 'after']], easterly: [[69, by({}), 0, '']] };
const STEADY = { westerly: [[146, by({ 7: 21, 11: 12, 19: 18 }), 0, '']], easterly: [[86, by({ 7: 9, 19: 4 }), 0, '']] };
const INDEX = { districts: ['TW9', 'SW6', 'E14'], first: 6, last: 22, switch: 15 };
const HOURS = {
  'TW9.json': { district: 'TW9', airports: { LHR: { cells: [PARTED], postcodes: { 'TW9 3PZ': 0 } } } },
  'SW6.json': { district: 'SW6', airports: { LHR: { cells: [PARTED], postcodes: { 'SW6 6EA': 0 } } } },
  'E14.json': { district: 'E14', airports: { LCY: { cells: [STEADY], postcodes: { 'E14 3TA': 0 } }, LHR: { cells: [{ edge: ['westerly', 'easterly'], ...PARTED }], postcodes: { 'E14 3TA': 0 } } } },
};
const PLACES = { 'TW9 3PZ': [51.4790, -0.2851, 'Richmond upon Thames', 'E09000027'], 'SW6 6EA': [51.4766, -0.2160, 'Hammersmith and Fulham', 'E09000013'], 'E14 3TA': [51.4900, -0.0130, 'Tower Hamlets', 'E09000030'] };
// E14 3TA's day figures come from here too, so two airports are on the page whatever the month's files say of it.
const E14 = { district: 'E14', postcodes: { 'E14 3TA': { LCY: [180, 60, 120], LHR: [[20, 260], 2, 90] } }, none: [], approx: [], other: [] };

const browser = await chromium.launch();
async function open({ width = 1366, height = 900, hours = HOURS, index = INDEX, hold = null, touch = width < 500, forced = null } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, reducedMotion: 'reduce', serviceWorkers: 'block' /* the site's worker fetches past page.route() */, ...(forced ? { forcedColors: 'active', colorScheme: forced } : {}) });
  const page = await context.newPage();
  const asked = [], errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => asked.push(r.url()));
  await stubLiveApi(page);
  await page.route('**goatcounter.com/**', (r) => r.abort());
  await page.route('https://api.postcodes.io/**', (r) => {
    const pc = decodeURIComponent(r.request().url().split('/postcodes/')[1] || '').split('?')[0].toUpperCase().replace(/\s+/g, '').replace(/(...)$/, ' $1');
    const p = PLACES[pc];
    if (!p) return r.fulfill({ status: 404, json: { status: 404, error: 'Postcode not found' } });
    return r.fulfill({ json: { status: 200, result: { postcode: pc, latitude: p[0], longitude: p[1], quality: 1, country: 'England', region: 'London', admin_district: p[2], outcode: pc.split(' ')[0], codes: { admin_district: p[3] } } } });
  });
  await page.route('**/data/planes/E14.json', (r) => r.fulfill({ json: E14 }));
  await page.route('**/data/planes-hours/*.json', async (r) => {
    const name = r.request().url().split('/').pop();
    if (hold?.names.includes(name)) await hold.until;
    const body = name === 'index.json' ? index : hours[name];
    return body ? r.fulfill({ json: body }) : r.fulfill({ status: 404, body: 'no' });
  });
  return { page, context, asked, errors };
}
const FRONT = { name: 'front page', root: '#ans-planes', go: (page, pc) => page.goto(`${BASE}/?postcode=${encodeURIComponent(pc)}`),
  search: async (page, pc) => { await page.fill('#pc', pc); await page.keyboard.press('Escape'); await page.locator('form.check button[type="submit"]').click(); },
  shown: (page) => page.locator('#ans-planes .planes-kind').first().waitFor() };
const MAP = { name: 'full map', root: '#sidebar-content [data-find="planes"]', go: (page, pc) => page.goto(`${BASE}/map/?postcode=${encodeURIComponent(pc)}`),
  search: async (page, pc) => { await page.fill('#search-input', pc); await page.keyboard.press('Enter'); },
  shown: async (page) => { await page.locator('#sidebar-content [data-find="planes"] details.tile').first().waitFor(); await page.evaluate(() => document.querySelectorAll('[data-find="planes"] details.tile').forEach((t) => { t.open = true; })); } };
const read = (page, root) => page.evaluate((sel) => [...document.querySelectorAll(`${sel} .hours`)].map((h) => ({ code: h.dataset.hours, head: h.querySelector('.hours-h').textContent, at: h.querySelector('.hours-at').value, say: h.querySelector('.hours-say').textContent, picked: [...h.querySelectorAll('g[data-picked]')].map((g) => Number(g.dataset.picked)), dark: [...new Set([...h.querySelectorAll('rect.is-pick')].map((r) => r.dataset.hour))] })), root);
const searchAgain = async (page, where, pc, blocks) => {
  await page.evaluate((sel) => document.querySelectorAll(`${sel} .hours`).forEach((h) => h.setAttribute('data-was', '')), where.root);
  await where.search(page, pc);
  await page.waitForFunction(([sel, n]) => !document.querySelector(`${sel} .hours[data-was]`) && document.querySelectorAll(`${sel} .hours`).length === n, [where.root, blocks], { timeout: 8000 });
};
const said = (page, root, text) => page.waitForFunction(([sel, t]) => [...document.querySelectorAll(`${sel} .hours-say`)].some((p) => p.textContent.includes(t)), [root, text], { timeout: 8000 });

async function picks(where, width) {
  const at = `${where.name}, ${width} px`;
  const { page, context, asked, errors } = await open({ width, height: width < 500 ? 844 : 900 });
  await where.go(page, 'TW9 3PZ');
  await where.shown(page);
  await said(page, where.root, '11am');
  const first = (await read(page, where.root))[0];
  ok(first.at === '11' && first.say === 'Between 11am and noon: flying west, about 37 on some days and almost none on others; flying east, almost none.' && first.picked.join() === '37,0,0', `${at}: opens on 11am, both halves of the day apart`, first);
  const box = await page.locator(`${where.root} .hours-at`).first().evaluate((s) => ({ h: s.getBoundingClientRect().height, font: parseFloat(getComputedStyle(s).fontSize), label: s.labels[0]?.textContent, wide: document.documentElement.scrollWidth - innerWidth }));
  ok(box.h >= 44 && box.font >= 16 && box.label === 'Viewing at' && box.wide <= 0, `${at}: a labelled control a finger can press, that no iPhone zooms for`, box);
  await page.waitForLoadState('networkidle').catch(() => {});
  // Nothing is counted from this address, so the names are caught where the page hands them over.
  await page.waitForFunction(() => typeof window.goatcounter?.count === 'function');
  await page.evaluate(() => { window.__counted = []; window.goatcounter.count = (v) => window.__counted.push(v.path); });
  const url = page.url(), before = asked.length;
  const kept = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]));
  await page.locator(`${where.root} .hours-at`).first().selectOption('19');
  await said(page, where.root, '7pm');
  const later = (await read(page, where.root))[0];
  ok(later.say.startsWith('Between 7pm and 8pm: flying west, about 40 on some days and almost none on others') && later.picked.join() === '0,40,0' && later.dark.join() === '19', `${at}: a pick changes the words, the figures and the dark bar together`, later);
  await page.locator(`${where.root} .hours-at`).first().selectOption('7');
  await said(page, where.root, '7am');
  await page.waitForTimeout(150);
  const sent = asked.slice(before).filter((u) => !u.includes('goatcounter.com'));
  ok(sent.length === 0 && page.url() === url, `${at}: a pick asks nothing of any server and is not in the address`, sent);
  ok(kept === await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie])), `${at}: and is not stored`);
  const counted = await page.evaluate(() => window.__counted);
  ok(counted.join() === (where === FRONT ? 'event/front-engaged,event/front-planes-hour' : 'event/panel-planes-hour'), `${at}: two picks are counted once, by name, never the hour`, counted);
  await searchAgain(page, where, 'SW6 6EA', 1);
  await where.shown(page);
  await said(page, where.root, '7am');
  ok((await read(page, where.root))[0].at === '7', `${at}: the next search keeps the hour`);
  await searchAgain(page, where, 'E14 3TA', 2);
  await where.shown(page);
  await page.locator(`${where.root} .hours-at`).nth(1).focus();
  await page.keyboard.press('End');
  await page.waitForFunction((sel) => [...document.querySelectorAll(`${sel} .hours-at`)].every((s) => s.value === '22'), where.root, { timeout: 5000 }).catch(() => {});
  const two = await read(page, where.root);
  ok(two.map((h) => h.at).join() === '22,22' && two.every((h) => h.say.startsWith('Between 10pm and 11pm')) && two.some((h) => h.say.includes('up to 19')), `${at}: from the keyboard, two airports move to one hour, and an edge says "up to"`, two);
  ok(new Set(await page.evaluate((sel) => [...document.querySelectorAll(`${sel} .hours-at`)].map((s) => s.id), where.root)).size === 2, `${at}: each picker has a label of its own`);
  ok(errors.length === 0, `${at}: no script error`, errors);
  await context.close();
}

async function without(where) {
  for (const [what, opts] of [['no hour files at all', { index: null, hours: {} }], ['a district not listed', { index: { ...INDEX, districts: ['E14'] } }], ['a postcode with no hours', { hours: { 'TW9.json': { district: 'TW9', airports: {} } } }], ['a file that fails', { hours: {} }]]) {
    const { page, context, errors } = await open(opts);
    await where.go(page, 'TW9 3PZ');
    await where.shown(page);
    await page.waitForLoadState('networkidle').catch(() => {});
    ok((await read(page, where.root)).length === 0 && errors.length === 0, `${where.name}: ${what} leaves the day's figures and no picker`, errors);
    await context.close();
  }
}

async function late() {
  let free;
  const until = new Promise((r) => { free = r; });
  const { page, context } = await open({ hold: { names: ['TW9.json'], until } });
  await FRONT.go(page, 'TW9 3PZ');
  await FRONT.shown(page);
  ok((await read(page, FRONT.root)).length === 0, "front page: the day's figures do not wait for the hours");
  // What is under the hours must not jump when they land: measured where it stands, from the room kept to the block drawn.
  for (const [pc, airports] of [['TW9 3PZ', 1], ['E14 3TA', 2]]) for (const width of [390, 1366]) {
    let land;
    // Two airports as they nearly always are: neither parted at 3pm (1 postcode in 110 has two with one parted, 2026-12-31).
    const E14_STEADY = { district: 'E14', airports: { LCY: HOURS['E14.json'].airports.LCY, LHR: { cells: [STEADY], postcodes: { 'E14 3TA': 0 } } } };
    const slow = await open({ width, hours: { ...HOURS, 'E14.json': E14_STEADY }, hold: { names: ['TW9.json', 'E14.json'], until: new Promise((r) => { land = r; }) } });
    const under = () => slow.page.evaluate(() => document.querySelector('#ans-planes .planes-more').getBoundingClientRect().top - document.querySelector('#ans-planes').getBoundingClientRect().top);
    await FRONT.go(slow.page, pc);
    await FRONT.shown(slow.page);
    await slow.page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {});
    const held = await under();
    land();
    await slow.page.waitForFunction((n) => document.querySelectorAll('#ans-planes .hours').length === n, airports, { timeout: 8000 });
    const landed = await under();
    ok(Math.abs(landed - held) <= 75, `front page, ${width} px: room is kept for ${airports === 1 ? 'one airport' : 'two airports'}, so what is under the hours stays put`, { held, landed });
    await slow.context.close();
  }
  await FRONT.search(page, 'SW6 6EA');
  await page.waitForFunction(() => document.querySelectorAll('#ans-planes .hours').length === 1);
  free();
  await page.waitForTimeout(400);
  ok((await read(page, FRONT.root)).length === 1, "front page: an earlier search's hours never join a newer answer");
  await context.close();
}

/** On the map the hours sit inside the tile, so a slow file must not hold the tile back, nor its arrival disturb a visitor. */
async function lateOnMap() {
  let free;
  const until = new Promise((r) => { free = r; });
  const { page, context, errors } = await open({ hold: { names: ['TW9.json'], until } });
  await MAP.go(page, 'TW9 3PZ');
  const tile = `${MAP.root} details.tile`;
  const came = await page.waitForSelector(tile, { timeout: 8000, state: 'attached' }).then(() => true, () => false);
  ok(came && (await read(page, MAP.root)).length === 0, "full map: the planes tile does not wait for the hours");
  if (came) {
    const state = () => page.evaluate((sel) => { const t = document.querySelector(sel); const about = t?.querySelector('.air-about'); return { tile: t?.open, about: about?.open, focus: document.activeElement === about?.querySelector('summary') }; }, tile);
    await page.evaluate((sel) => { const t = document.querySelector(sel); t.open = true; const a = t.querySelector('.air-about'); a.open = true; a.querySelector('summary').focus(); }, tile);
    await page.evaluate(() => { setPersona('family'); return new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); }); });
    const redrawn = await state();
    ok(redrawn.tile && redrawn.about && redrawn.focus, 'full map: a profile change while the hours are on their way shuts nothing and keeps the focus', redrawn);
    free();
    await page.waitForFunction((sel) => document.querySelector(`${sel} .hours`), MAP.root, { timeout: 8000 }).catch(() => {});
    const now = await page.evaluate((sel) => { const t = document.querySelector(sel); const notes = [...t.querySelectorAll('.t-body li')].map((l) => l.textContent); return { hours: t.querySelectorAll('.hours').length, open: t.open, focus: t.contains(document.activeElement), about: t.querySelectorAll('.air-about').length === 1 && t.querySelector('.air-about').open && document.activeElement === t.querySelector('.air-about summary'), twice: notes.length - new Set(notes).size }; }, tile);
    ok(now.hours === 1 && now.open && now.focus && now.about && now.twice === 0, 'full map: late hours join the open tile once, and what was open and focused in it stays so', now);
    // Joined late or drawn with the tile, it is the same tile: words, chart, order and pill.
    const markup = (on) => on.evaluate((sel) => { const c = document.querySelector(sel).cloneNode(true); c.querySelectorAll('details').forEach((d) => d.removeAttribute('open')); c.removeAttribute('open'); return c.outerHTML; }, tile);
    const atOnce = await open({});
    await MAP.go(atOnce.page, 'TW9 3PZ');
    await atOnce.page.waitForSelector(`${MAP.root} .hours`, { timeout: 8000, state: 'attached' });
    await atOnce.page.waitForSelector(`${MAP.root} .air-about`, { timeout: 8000, state: 'attached' });
    const [joined, direct] = [await markup(page), await markup(atOnce.page)];
    ok(joined === direct, 'full map: hours that join late make the same tile as hours drawn with it', { at: [...joined].findIndex((ch, i) => ch !== direct[i]), lengths: [joined.length, direct.length] });
    await atOnce.context.close();
    await page.locator(`${MAP.root} .hours-at`).selectOption('19');
    await said(page, MAP.root, '7pm');
  }
  ok(errors.length === 0, 'full map, late hours: no script error', errors);
  free();
  await context.close();
}

async function narrow(where) {
  const { page, context } = await open({ width: 320, height: 568 });
  await where.go(page, 'E14 3TA');
  await where.shown(page);
  await page.waitForFunction((sel) => document.querySelectorAll(`${sel} .hours`).length === 2, where.root);
  const out = await page.evaluate((sel) => [...document.querySelectorAll(`${sel} .hours *`)].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.right > innerWidth + 0.5 || b.left < -0.5); }).map((e) => e.tagName + e.textContent.slice(0, 20)), where.root);
  ok(out.length === 0, `${where.name}, 320 px: nothing passes the edge`, out);
  await context.close();
}

const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).map(Number).map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
async function colours(where, forced) {
  const { page, context } = await open({ forced });
  await where.go(page, 'TW9 3PZ');
  await where.shown(page);
  await said(page, where.root, '11am');
  const c = await page.evaluate((sel) => {
    const h = document.querySelector(`${sel} .hours`);
    let e = h, paper = 'rgba(0, 0, 0, 0)';
    while (e && /, 0\)$|transparent/.test(paper)) { paper = getComputedStyle(e).backgroundColor; e = e.parentElement; }
    if (/, 0\)$|transparent/.test(paper)) { const c = document.body.appendChild(document.createElement('i')); c.style.color = 'Canvas'; paper = getComputedStyle(c).color; c.remove(); }
    const other = getComputedStyle(h.querySelector('rect:not(.is-pick)'));
    const words = [...h.querySelectorAll('.hours-chart text')].map((t) => getComputedStyle(t).fill);
    // The day's own chart and the air's take their ink from the same two names.
    const others = [...document.querySelectorAll('svg[data-air-chart] text, svg[data-planes-chart] text')].map((t) => getComputedStyle(t).fill);
    return { words, others, paper, bar: other.fill, edge: other.stroke === 'none' ? other.fill : other.stroke, pick: getComputedStyle(h.querySelector('rect.is-pick')).fill };
  }, where.root);
  const [a, b, d] = [ratio(c.edge, c.paper), ratio(c.pick, c.paper), ratio(c.bar, c.pick)];
  ok(a >= 3 && b >= 3 && d >= 3, `${where.name}${forced ? `, ${forced} contrast theme` : ''}: bars 3:1 from the page, the picked one apart from the rest`, { ...c, a, b, d });
  ok(c.words.length > 5 && c.words.every((w) => ratio(w, c.paper) >= 4.5), `${where.name}${forced ? `, ${forced} contrast theme` : ''}: every word of the chart can be read`, { paper: c.paper, words: [...new Set(c.words)] });
  if (forced) ok(c.others.length > 10 && c.others.every((w) => ratio(w, c.paper) >= 4.5), `${where.name}, ${forced} contrast theme: and every word of the planes and air charts`, { paper: c.paper, count: c.others.length, words: [...new Set(c.others)] });
  await context.close();
}

try {
  await Promise.all([picks(FRONT, 390), picks(FRONT, 1366), picks(MAP, 390), picks(MAP, 1366)]);
  await Promise.all([without(FRONT), without(MAP), late(), lateOnMap(), narrow(FRONT), narrow(MAP)]);
  await Promise.all([FRONT, MAP].flatMap((w) => [colours(w, null), colours(w, 'light'), colours(w, 'dark')]));
} catch (e) {
  ok(false, 'the test ran to its end', e.message);
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
