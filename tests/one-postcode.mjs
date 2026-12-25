// "One street, taken apart" and "Beyond one street" on the front page (Bill's picks, 2026-12-10;
// claude.ai/artifact/YSQE9pzzSBUJG3JqwgTmB8 and claude.ai/artifact/TzJ5JaHmsAm5HwMCgoWwiN): a film of the example's own streets
// lifting apart into planes, noise and air, each layer's figure a button that opens what it means; then three tiles that show
// a real search, the sample report and the API's real answer.
//
// WHAT CAN GO WRONG, each reached on purpose in a browser that plays the film:
//   - fetched by a visitor who never scrolls (the picture sits just under a first screen, so "near" alone fetched it);
//   - stopping anywhere but apart, with a label missing, or never (over 5 s of movement needs a pause control: WCAG 2.2.2);
//   - closing under someone already reading it, because the film arrived after they did;
//   - moving for a visitor who asked for no motion; or refusing to when that visitor presses Play (a press is a request);
//   - a film that cannot load leaving an empty box, or a press that says nothing;
//   - a film shown before it is all here: it stuttered on a slow line and stuck half open on a lost one, its labels off;
//   - a second press a moment after the first leaving the layers apart with no labels (code review, 2026-12-10);
//   - the picture taking a slow phone's line from the answer above it;
//   - a label too pale for the model's own shadow behind it (WCAG 1.4.3), or a line lost in a contrast theme;
//   - a figure typed into the page: the stubbed answer is NOT the live one, so a typed figure is a wrong one here;
//   - labels, or what one of them opens, over each other or off the card, at any width, under WCAG 1.4.12's spacing too;
//   - a button with nothing to open, two open at once, or a figure the keyboard is on fading out with the film;
//   - the picture of areas that fit showing anything but what Find areas answers; a tile left with an empty box.
//
//   node tests/one-postcode.mjs   (in preflight, blocking)
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stubLiveApi } from './stub-live-api.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8951;
const TYPES = { '.html': 'text/html', '.mjs': 'application/javascript', '.js': 'application/javascript', '.json': 'application/json', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp', '.mp4': 'video/mp4', '.csv': 'text/csv', '.svg': 'image/svg+xml', '.png': 'image/png' };
// As home-deploy uploads them: the page at /, its film and still under /one-postcode/, the short films' posters under /films/. With ranges, as CloudFront answers.
let line = 'good'; // 'slow': 50 KB a tenth of a second. 'cut': 200 KB, then the line is lost. 'dead': never an answer.
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/home/index.html';
  else if (p.startsWith('/one-postcode/') || p.startsWith('/reports/') || p.startsWith('/films/')) p = `/home${p}`;
  try {
    const buf = await readFile(join(ROOT, p));
    const head = { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream', 'Accept-Ranges': 'bytes' };
    if (p.endsWith('.mp4') && line !== 'good') {
      if (line === 'dead') return;
      res.writeHead(200, { ...head, 'Content-Length': buf.length });
      if (line === 'cut') { res.write(buf.subarray(0, 200_000)); setTimeout(() => res.destroy(), 400); return; }
      for (let i = 0; i < buf.length && !res.destroyed; i += 50_000) { res.write(buf.subarray(i, i + 50_000)); await new Promise((r) => setTimeout(r, 100)); }
      res.end();
      return;
    }
    const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    if (!m) { res.writeHead(200, head); res.end(buf); return; }
    const end = m[2] ? Number(m[2]) : buf.length - 1;
    res.writeHead(206, { ...head, 'Content-Range': `bytes ${m[1]}-${end}/${buf.length}` });
    res.end(buf.subarray(Number(m[1]), end + 1));
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

// The planes files are a gitignored build, so they are stubbed in their written shape, with a figure the live file lacks.
const PLANES = {
  'airports.json': { classes: ['westerly', 'easterly', 'mixed'], districts: ['TW9'], bar_full: 400, definition: 'Overhead means more than halfway up the sky (48.5 degrees or more).',
    direction_rule: 'One way.', postcodes_rule: 'PO boxes are left out.', airports: { LHR: { share_pct: { westerly: 56, easterly: 29, mixed: 15 }, months: ['202601', '202608'] } }, credits: ['Flight tracks: adsb.lol (ODbL 1.0)'] },
  'TW9.json': { district: 'TW9', postcodes: { 'TW9 3PZ': { LHR: [287, 4, 168] } }, none: [], approx: [], other: [] },
};

let passed = 0;
let failed = 0;
const ok = (cond, name, detail = '') => {
  if (cond) passed += 1; else failed += 1;
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${name}${cond || !detail ? '' : `: ${detail}`}`);
};

const browser = await chromium.launch();
async function visit({ width = 1366, height = 900, motion = 'no-preference', film = 'serve', env = 'stub', csv = 'serve', map = 'serve', init = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: motion, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const asked = [];
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route((url) => url.hostname !== '127.0.0.1', (r) => r.abort());
  await stubLiveApi(page);
  if (env === 'fail') await page.route((url) => url.pathname.endsWith('/v1/environment'), (r) => r.abort());
  if (csv === 'fail') await page.route('**/*.csv', (r) => r.abort());
  await page.route('**/data/planes/*.json', (r) => {
    const body = PLANES[new URL(r.request().url()).pathname.split('/').pop()];
    return body ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) }) : r.fulfill({ status: 404, body: '' });
  });
  await page.route('**/data/planes-layer/index.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"steps":[]}' }));
  let release = () => {};
  const held = new Promise((r) => { release = r; });
  if (map === 'late') await page.route('**/data/borough-extra.json', async (r) => { await held; await r.continue().catch(() => {}); });
  await page.route('**/one-postcode/**/*.mp4', async (r) => {
    asked.push(r.request().url());
    if (film === 'missing') return r.fulfill({ status: 404, body: '' });
    if (film === 'late') await held;
    return r.continue().catch(() => {});
  });
  await page.addInitScript(() => {
    // Every moment the film is seen playing, so "it never moved" is read from the film and not from a class.
    window.__moved = [];
    document.addEventListener('timeupdate', (e) => { if (!e.target.paused) window.__moved.push(e.target.currentTime); }, true);
  });
  if (init) await page.addInitScript(init);
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => !document.getElementById('apart-play')?.hidden, null, { timeout: 15000 });
  return { ctx, page, asked, errors, release };
}
const state = (page) => page.evaluate(() => {
  const fig = document.getElementById('apart');
  const v = fig.querySelector('video');
  // A label's box is its <li> on a wide card and its key on a narrow one: both fade, both are read.
  const shown = [...fig.querySelectorAll('.apart-labels > li, .ap-key')].map((l) => Number(getComputedStyle(l).opacity));
  return {
    film: v ? getComputedStyle(v).visibility === 'visible' : false, t: v ? v.currentTime : null, paused: v ? v.paused : null,
    labels: Math.min(...shown), hidden: Math.max(...shown) === 0, button: document.getElementById('apart-play').textContent,
    said: fig.querySelector('.apart-said').textContent, still: ((i) => (i ? i.complete && i.naturalWidth : 0))(fig.querySelector('.apart-pic img')),
  };
});
const APART = [3.3, 3.6]; // frame 100 of 30 a second, and at most a few frames of a busy machine
const heldApart = (s) => s.film && s.paused && s.t >= APART[0] && s.t < APART[1] && s.labels === 1;
const waitHeld = (page) => page.waitForFunction(([a, b]) => {
  const v = document.querySelector('#apart video');
  return v && v.paused && v.currentTime >= a && v.currentTime < b && [...document.querySelectorAll('.apart-labels > li, .ap-key')].every((l) => getComputedStyle(l).opacity === '1');
}, APART, { timeout: 20000 }).catch(() => {});
const wheelTo = async (page, part = 0.35) => {
  for (let i = 0; i < 120; i += 1) {
    await page.mouse.wheel(0, 60);
    await page.waitForTimeout(40);
    if (await page.evaluate((x) => { const r = document.querySelector('.apart-pic').getBoundingClientRect(); return r.top < innerHeight * x; }, part)) return;
  }
};

console.log('Arriving by scrolling');
{
  const { ctx, page, asked, errors } = await visit();
  await page.waitForTimeout(1200);
  ok(asked.length === 0, 'a visitor who never scrolls fetches no film', `${asked.length} requests`);
  await page.mouse.move(400, 500);
  await wheelTo(page);
  await page.waitForFunction(() => { const v = document.querySelector('#apart video'); return v && !v.paused && v.currentTime > 0.2 && v.currentTime < 1.4; }, null, { timeout: 8000 }).catch(() => {});
  const opening = await state(page);
  ok(opening.film && !opening.paused && opening.hidden && opening.button === 'Pause', 'it opens from closed, its labels off, with a way to pause it', JSON.stringify(opening));
  await waitHeld(page);
  const end = await state(page);
  ok(heldApart(end) && end.button === 'Play again', 'it stops apart, every label on, and offers Play again', JSON.stringify(end));
  await page.waitForTimeout(1500);
  const later = await state(page);
  ok(later.paused && later.t === end.t, 'and stays stopped', JSON.stringify(later));
  const first = await page.evaluate(() => Math.max(...window.__moved));
  ok(first < 3.7, 'the movement nobody asked for is under 5 seconds (WCAG 2.2.2)', String(first));

  await page.click('#apart-play');
  await page.waitForTimeout(350);
  const pressed = await state(page);
  ok(!pressed.paused && pressed.hidden, 'Play again shows at once: the labels leave', JSON.stringify(pressed));
  await page.waitForFunction(() => document.querySelector('#apart video').currentTime > 5.1, null, { timeout: 8000 }).catch(() => {});
  const closing = await state(page);
  await page.click('#apart-play');
  await page.waitForFunction(() => document.getElementById('apart-play').textContent !== 'Pause', null, { timeout: 3000 }).catch(() => {});
  const stopped = await state(page);
  ok(closing.t > 5 && stopped.paused && stopped.button === 'Play', 'it closes, and Pause stops it where it is', JSON.stringify({ closing, stopped }));
  await page.click('#apart-play');
  await waitHeld(page);
  const again = await state(page);
  ok(heldApart(again) && again.button === 'Play again', 'Play carries on: closed, then apart again, and stops there', JSON.stringify(again));
  ok(errors.length === 0, 'no script error', errors.join(' | '));
  await ctx.close();
}

// A laptop at 400% zoom, and a phone on its side: half the picture is more than the window can show. Judged on half alone, the
// film closed the picture, took the figures off and never opened it (code review, 2026-12-10).
console.log('A window too short for half the picture');
for (const [width, height] of [[384, 176], [780, 320]]) {
  const { ctx, page, errors } = await visit({ width, height });
  await page.mouse.move(width / 2, height / 2);
  await wheelTo(page, 0.1);
  const most = await page.evaluate(() => innerHeight / document.querySelector('.apart-pic').getBoundingClientRect().height);
  await waitHeld(page);
  const end = await state(page);
  ok(heldApart(end), `${width}x${height}: it opens and puts its figures on`, JSON.stringify({ most, ...end }));
  if (width === 384) ok(most < 0.5, `${width}x${height}: and the window is one that can never show half`, String(most));
  ok(errors.length === 0, `${width}x${height}: no script error`, errors.join(' | '));
  await ctx.close();
}

// Play and the figures sit below the map and say nothing about its answer: a press must not stand the example down.
console.log('A press before the example has landed');
{
  const { ctx, page, release } = await visit({ motion: 'reduce', map: 'late' });
  await page.locator('#apart-play').click();
  await page.waitForTimeout(400);
  const early = await page.evaluate(() => document.querySelectorAll('#map .boro').length);
  release();
  const landed = await page.waitForFunction(() => document.getElementById('ans-example')?.hidden === false, null, { timeout: 12000 }).then(() => true).catch(() => false);
  ok(early === 0 && landed, 'the example still opens the page', JSON.stringify({ early, landed }));
  await ctx.close();
}

console.log('The film arrives after the visitor');
{
  const { ctx, page, asked, release } = await visit({ film: 'late' });
  await page.mouse.move(400, 500);
  await wheelTo(page);
  await page.waitForTimeout(400);
  const waiting = await state(page);
  ok(asked.length > 0 && !waiting.film && waiting.labels === 1 && waiting.still > 0, 'until it comes, the finished picture and its labels', JSON.stringify(waiting));
  release();
  await page.waitForTimeout(2500);
  const after = await state(page);
  ok(!after.film && after.labels === 1 && after.button === 'Play', 'it never closes under someone already reading it', JSON.stringify(after));
  await page.evaluate(() => { window.__moved.length = 0; });
  await page.click('#apart-play');
  await page.waitForFunction(() => window.__moved.length > 0, null, { timeout: 8000 }).catch(() => {});
  const from = await page.evaluate(() => window.__moved[0]);
  ok((await state(page)).film && from >= 3.3, 'pressing Play goes on from the picture on show, not from the start', String(from));
  await waitHeld(page);
  ok(heldApart(await state(page)), 'and ends on it', JSON.stringify(await state(page)));
  await ctx.close();
}

console.log('Reduced motion');
{
  const { ctx, page, asked } = await visit({ motion: 'reduce' });
  await page.mouse.move(400, 500);
  await wheelTo(page);
  await page.waitForTimeout(1500);
  const s = await state(page);
  ok(asked.length === 0 && !s.film && s.labels === 1 && s.still > 0 && s.button === 'Play', 'nothing moves and nothing is fetched: the picture, its labels and Play', JSON.stringify({ asked: asked.length, s }));
  await page.click('#apart-play');
  // The press starts from the frame it ends on, so "held apart" is true before it moves: movement first, then the end.
  await page.waitForFunction(() => window.__moved.length > 3, null, { timeout: 8000 }).catch(() => {});
  await waitHeld(page);
  const moved = await page.evaluate(() => window.__moved.length);
  ok(moved > 3 && heldApart(await state(page)), 'pressing Play plays it, whatever the setting', JSON.stringify({ moved, s: await state(page) }));
  await ctx.close();
}

console.log('The film cannot load');
{
  const { ctx, page, errors } = await visit({ film: 'missing' });
  await page.mouse.move(400, 500);
  await wheelTo(page);
  await page.waitForTimeout(1200);
  const s = await state(page);
  ok(!s.film && s.labels === 1 && s.still > 0 && s.said === '', 'arriving: the finished picture, and nothing said about a film nobody asked for', JSON.stringify(s));
  await page.click('#apart-play');
  await page.waitForFunction(() => document.querySelector('.apart-said').textContent !== '', null, { timeout: 8000 }).catch(() => {});
  const p = await state(page);
  ok(/could not load/.test(p.said) && p.labels === 1 && !p.film, 'pressing Play says so', JSON.stringify(p));
  ok(errors.length === 0, 'no script error', errors.join(' | '));
  await ctx.close();
}

console.log('A slow line, a lost one, and one that never answers');
{
  line = 'slow';
  const { ctx, page } = await visit({ motion: 'reduce' });
  await page.locator('#apart').scrollIntoViewIfNeeded();
  await page.focus('#apart-play');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  const s = await state(page);
  const busy = await page.evaluate(() => [document.getElementById('apart-play').getAttribute('aria-disabled'), document.activeElement.id]);
  ok(s.button === 'Loading' && !s.film && s.labels === 1 && busy[0] === 'true' && busy[1] === 'apart-play', 'a press says Loading at once, keeps the picture and the keyboard its place', JSON.stringify({ s, busy }));
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__moved.length > 3, null, { timeout: 10000 }).catch(() => {});
  const end = await page.evaluate(() => { const v = document.querySelector('#apart video'); return v && v.buffered.length && v.buffered.end(0) >= v.duration - 0.1; });
  ok(end && (await state(page)).button === 'Pause', 'it starts only when the whole film is here', JSON.stringify({ end, s: await state(page) }));
  await waitHeld(page);
  ok(heldApart(await state(page)), 'and plays through', JSON.stringify(await state(page)));
  await ctx.close();
}
{
  line = 'cut';
  const { ctx, page, errors } = await visit();
  await page.mouse.move(400, 500);
  await wheelTo(page);
  await page.waitForTimeout(1500);
  const s = await state(page);
  ok(!s.film && s.labels === 1 && s.still > 0 && s.button === 'Play' && s.said === '', 'a line lost part way: the finished picture, never a film stuck half open', JSON.stringify(s));
  await page.click('#apart-play');
  await page.waitForFunction(() => document.querySelector('.apart-said').textContent !== '', null, { timeout: 5000 }).catch(() => {});
  const p = await state(page);
  ok(/could not load/.test(p.said) && p.button === 'Play' && !p.film && p.labels === 1, 'and a press says so', JSON.stringify(p));
  line = 'good';
  await page.click('#apart-play');
  await page.waitForFunction(() => window.__moved.length > 3, null, { timeout: 8000 }).catch(() => {});
  const again = await state(page);
  ok(again.film && again.said === '', 'the next press, with the line back, plays it', JSON.stringify(again));
  ok(errors.length === 0, 'no script error', errors.join(' | '));
  await ctx.close();
}
{
  line = 'dead';
  const { ctx, page } = await visit({ motion: 'reduce' });
  await page.locator('#apart').scrollIntoViewIfNeeded();
  await page.click('#apart-play');
  await page.waitForFunction(() => document.querySelector('.apart-said').textContent !== '', null, { timeout: 11000 }).catch(() => {});
  const s = await state(page);
  ok(/could not load/.test(s.said) && s.button === 'Play', 'a server that never answers is given up, and said', JSON.stringify(s));
  line = 'good';
  await ctx.close();
}

console.log('A phone saving power, and one saving data');
{
  const { ctx, page } = await visit({ init: () => {
    const play = HTMLMediaElement.prototype.play;
    window.__refuse = true;
    HTMLMediaElement.prototype.play = function () { return window.__refuse ? Promise.reject(new DOMException('no', 'NotAllowedError')) : play.call(this); };
  } });
  await page.mouse.move(400, 500);
  await wheelTo(page);
  await page.waitForTimeout(1200);
  const s = await state(page);
  ok(!s.film && s.labels === 1 && s.button === 'Play' && s.said === '', 'refused on arriving: the finished picture', JSON.stringify(s));
  await page.click('#apart-play');
  await page.waitForFunction(() => document.querySelector('.apart-said').textContent !== '', null, { timeout: 5000 }).catch(() => {});
  ok(/ready\. Press Play once more/.test((await state(page)).said), 'a press refused too says what to do', JSON.stringify(await state(page)));
  await page.evaluate(() => { window.__refuse = false; });
  await page.click('#apart-play');
  await page.waitForFunction(() => window.__moved.length > 3, null, { timeout: 8000 }).catch(() => {});
  ok((await state(page)).film, 'and the next one plays', JSON.stringify(await state(page)));
  await ctx.close();
}
{
  const { ctx, page, asked } = await visit({ init: () => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }) });
  await page.mouse.move(400, 500);
  await wheelTo(page);
  await page.waitForTimeout(1200);
  const s = await state(page);
  ok(asked.length === 0 && !s.film && s.labels === 1 && s.button === 'Play', 'saving data: no film unless it is asked for', JSON.stringify({ asked: asked.length, s }));
  await ctx.close();
}

console.log('A second press a moment after the first');
for (const gap of [0, 250, 400]) {
  const { ctx, page } = await visit();
  await page.mouse.move(400, 500);
  await wheelTo(page);
  await waitHeld(page);
  // Timed in the page: the closing starts about 0.6 s after the press, and a round trip to here can take longer than that.
  await page.evaluate((ms) => { const b = document.getElementById('apart-play'); b.click(); if (ms) setTimeout(() => b.click(), ms); else requestAnimationFrame(() => requestAnimationFrame(() => b.click())); }, gap);
  await page.waitForTimeout(gap + 1100);
  const s = await state(page);
  ok(s.paused && s.t < 4.8 && s.labels === 1 && s.button === 'Play again', `${gap} ms later: stopped apart, its labels back`, JSON.stringify(s));
  await ctx.close();
}

console.log("The answer's line first");
for (const [width, height] of [[1366, 900], [390, 844], [360, 740]]) {
  let release;
  const held = new Promise((r) => { release = r; });
  const { ctx, page } = await (async () => {
    const c = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    const p = await c.newPage();
    await p.route((url) => url.hostname !== '127.0.0.1', (r) => r.abort());
    await stubLiveApi(p);
    await p.route((url) => url.pathname.endsWith('/v1/environment'), async (r) => { await held; await r.fallback(); });
    return { ctx: c, page: p };
  })();
  const stills = [];
  page.on('request', (r) => { if (r.url().endsWith('/still.webp')) stills.push(r.url()); });
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const before = stills.length;
  const rooms = () => page.evaluate(() => ['#apart', '#way-fit', '#way-api'].map((q) => Math.round(document.querySelector(q).getBoundingClientRect().height)));
  const [room] = await rooms();
  // The tiles are measured in view: the map of areas is drawn as it nears the screen, from files this page already has.
  const tiles = await page.evaluate(() => { const f = document.querySelector('#way-fit'); return f.childElementCount ? null : [f, document.querySelector('#way-api')].map((x) => Math.round(x.getBoundingClientRect().height)); });
  release();
  // On a phone the section is too far down to be filled yet: there the picture comes with the first scroll.
  if (width < 700) await page.mouse.wheel(0, 40);
  await page.waitForFunction(() => document.querySelector('#apart .apart-pic img')?.naturalWidth > 0, null, { timeout: 8000 }).catch(() => {});
  ok(before === 0 && stills.length === 1, `${width}px: the picture waits for the answer, then comes ${width < 700 ? 'with the first scroll' : 'by itself'}`, JSON.stringify({ before, after: stills.length }));
  await page.locator('#apart').scrollIntoViewIfNeeded();
  const filled = await page.waitForSelector('#apart .is-open .ap-more', { timeout: 8000 }).then(() => true).catch(() => false);
  const [after] = await rooms();
  ok(filled && Math.abs(room - after) <= 1 && room > 300, `${width}px: its room, and the room for what the figure means, was kept from the first frame`, JSON.stringify({ room, after }));
  await page.locator('#way-fit').scrollIntoViewIfNeeded();
  await page.waitForSelector('#way-fit svg', { timeout: 8000 }).catch(() => {});
  const [, fit, api] = await rooms();
  ok(tiles && Math.abs(tiles[0] - fit) <= 2 && Math.abs(tiles[1] - api) <= 2, `${width}px: so was the room for the areas that fit and for the API's answer`, JSON.stringify({ tiles, fit, api }));
  await ctx.close();
}
{
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.route((url) => url.hostname !== '127.0.0.1', (r) => r.abort());
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
  const shown = await page.locator('.apart-pic img[src]').count();
  ok(shown === 1 && await page.locator('.apart-pic img[src]').isVisible(), 'without scripts the picture is there', String(shown));
  const bare = [await page.locator('#way-fit').boundingBox(), await page.locator('#way-json').boundingBox()].map((b) => b?.height ?? 0);
  ok(bare.every((h) => h === 0), 'and no empty box waits for a script', JSON.stringify(bare));
  await ctx.close();
}

console.log('What the layers say');
const labelText = (page) => page.evaluate(() => [...document.querySelectorAll('.ap-key')].map((l) => l.innerText.replace(/\s+/g, ' ').trim()));
const opened = (page) => page.evaluate(() => {
  const seen = [...document.querySelectorAll('#apart .ap-more')].filter((m) => m.checkVisibility({ visibilityProperty: true, opacityProperty: true }));
  return { pressed: [...document.querySelectorAll('button.ap-key[aria-expanded="true"]')].map((b) => b.getAttribute('aria-controls')), seen: seen.map((m) => m.id),
    says: seen.map((m) => [...m.children].filter((x) => !x.matches('.ap-what, .ap-bar')).map((x) => x.innerText.replace(/\s+/g, ' ').trim()).join(' | ')).join(), bars: seen.flatMap((m) => [...m.querySelectorAll('.ap-bar')].map((x) => [x.querySelector('i').style.width, x.querySelector('b')?.style.left || null])), focus: document.activeElement?.getAttribute('aria-controls') };
});
const planesIn = (page) => page.waitForSelector('[data-apart="planes"] button', { timeout: 10000 }).catch(() => {});
for (const [width, height] of [[1366, 900], [390, 844]]) {
  const { ctx, page } = await visit({ width, height, motion: 'reduce' });
  await page.locator('#apart').scrollIntoViewIfNeeded();
  await planesIn(page);
  const says = await labelText(page);
  ok(JSON.stringify(says) === JSON.stringify(['287 planes a day, flying west', '56 dB aircraft noise', '53.1 dB road noise', '16.3 µg/m³ NO₂ in the air', 'TW9 3PZ in Kew']),
    `${width}px: each figure from the answer, none typed`, JSON.stringify(says));
  const first = await opened(page);
  ok(JSON.stringify([first.pressed, first.seen]) === '[["apart-aircraft"],["apart-aircraft"]]' && first.says === 'Over the WHO guideline of 45, the black line.' && JSON.stringify(first.bars) === '[["62.2%","50%"]]',
    `${width}px: it opens on aircraft noise, against its guideline`, JSON.stringify(first));
  await page.focus('[data-apart="road"] button');
  await page.keyboard.press('Enter');
  const road = await opened(page);
  ok(JSON.stringify([road.pressed, road.seen, road.focus]) === '[["apart-road"],["apart-road"],"apart-road"]' && road.says === 'Over the WHO guideline of 53, the black line.', `${width}px: another opens in its place, and the keyboard stays where it was`, JSON.stringify(road));
  await page.click('[data-apart="air"] button');
  const air = await opened(page);
  ok(JSON.stringify([air.pressed, air.seen]) === '[["apart-air"],["apart-air"]]' && air.says === 'The black line is the WHO guideline of 10.' && JSON.stringify(air.bars) === '[["40.8%","25%"]]', `${width}px: the air against its guideline, with no verdict`, JSON.stringify(air));
  await page.click('[data-apart="planes"] button');
  const planes = await opened(page);
  ok(planes.seen.join() === 'apart-planes' && /^Flying west 56% of days 287 Both ways 15% of days 168 Flying east 29% of days 4 \| Heathrow, January to August 2026\. How they are counted$/.test(planes.says) && planes.bars.length === 3,
    `${width}px: the planes, each kind of day on its own`, JSON.stringify(planes));
  await page.click('[data-apart="planes"] button');
  const none = await opened(page);
  ok(none.pressed.length === 0 && none.seen.length === 0, `${width}px: pressing the open one closes it`, JSON.stringify(none));
  ok(await page.locator('.ap-key:not(button)').count() === 1, `${width}px: the street, which has nothing to open, is no button`);

  // The sources open over the picture, so they must be easy to send away.
  const credit = page.locator('.apart-foot details p');
  ok(await page.locator('.apart-foot a[href="https://www.openstreetmap.org/copyright"]').isVisible() && !(await credit.isVisible()), `${width}px: OpenStreetMap's credit is on show, the rest one press away`);
  await page.focus('.apart-foot summary');
  await page.keyboard.press('Enter');
  const text = await credit.innerText();
  ok(/NO₂: DEFRA.s map, modelled, 2024\./.test(text) && ['Noise: DEFRA', 'OS data © Crown copyright', 'OpenStreetMap contributors', 'Environment Agency copyright', 'adsb.lol'].every((n) => text.includes(n)),
    `${width}px: Sources names every one, the air map's year the answer's`, text);
  const inside = await page.evaluate(() => { const a = document.getElementById('apart').getBoundingClientRect(), b = document.querySelector('.apart-foot details p').getBoundingClientRect(); return b.top >= a.top && b.bottom <= a.bottom && b.left >= a.left && b.right <= a.right; });
  ok(inside, `${width}px: and all of it can be read`);
  await page.keyboard.press('Escape');
  ok(!(await credit.isVisible()) && await page.evaluate(() => document.activeElement?.tagName === 'SUMMARY'), `${width}px: Escape closes it, and the keyboard keeps its place`);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Shift+Tab');
  ok(!(await credit.isVisible()), `${width}px: so does moving on`);
  await ctx.close();
}
{
  const { ctx, page } = await visit({ width: 390, height: 844, motion: 'reduce', env: 'fail' });
  await page.locator('#apart').scrollIntoViewIfNeeded();
  await page.waitForSelector('#apart.no-answer', { state: 'attached', timeout: 8000 }).catch(() => {});
  const bare = await labelText(page);
  ok(JSON.stringify(bare) === JSON.stringify(['planes overhead', 'aircraft noise', 'road noise', 'NO₂ in the air', 'TW9 3PZ in Kew']) && await page.locator('button.ap-key').count() === 0, 'with no answer each layer is named, with no figure and no button', JSON.stringify(bare));
  const gap = await page.evaluate(() => Math.round(document.querySelector('.apart-foot').getBoundingClientRect().top - document.querySelector('.apart-pic img').getBoundingClientRect().bottom));
  ok(gap <= 2, 'and the room for what they mean is given back', String(gap));
  await page.setViewportSize({ width: 1366, height: 900 });
  const tile = await page.evaluate(() => ({ pre: document.getElementById('way-json').getBoundingClientRect().height, words: document.querySelector('#way-api h3').getBoundingClientRect().left - document.querySelector('#way-api').getBoundingClientRect().left }));
  ok(tile.pre === 0 && tile.words < 40, "the API's tile is its words alone, never an empty box", JSON.stringify(tile));
  await ctx.close();
}
{
  // The film takes the labels off; the one the keyboard is on stays (WCAG 2.4.7).
  const { ctx, page } = await visit();
  await page.mouse.move(400, 500);
  await wheelTo(page);
  await waitHeld(page);
  await page.click('#apart-play');
  await page.keyboard.press('Shift+Tab');
  await page.waitForTimeout(500);
  const on = await page.evaluate(() => {
    const at = document.activeElement.closest('.apart-labels > li');
    const seen = (li) => Number(getComputedStyle(li).opacity) * Number(getComputedStyle(li.querySelector('.ap-key')).opacity);
    return { moving: document.getElementById('apart').classList.contains('is-moving'), at: at && seen(at), others: [...document.querySelectorAll('.apart-labels > li')].filter((l) => l !== at).map(seen) };
  });
  ok(on.moving && on.at === 1 && Math.max(...on.others) === 0, 'while the film moves, the figure the keyboard is on stays to be seen', JSON.stringify(on));
  await ctx.close();
}

console.log('Beyond one street');
{
  const { ctx, page, errors } = await visit({ motion: 'reduce' });
  await page.locator('#way-fit').scrollIntoViewIfNeeded();
  await page.waitForSelector('#way-fit svg', { timeout: 10000 }).catch(() => {});
  const tile = await page.evaluate(() => ({ chips: [...document.querySelectorAll('.way-chips li')].map((c) => c.innerText), all: document.querySelectorAll('#way-fit path').length, fits: document.querySelectorAll('#way-fit path.is-fit').length,
    said: document.querySelector('#way-fit figcaption')?.innerText, drawn: [...document.querySelectorAll('#way-fit path')].every((p) => p.getBBox().width > 1), ...document.getElementById('way-fit').dataset }));
  // The same search, made by hand in Find areas.
  await page.click('.way a[href="#find"]');
  await page.selectOption('#fit-where', tile.city);
  await page.selectOption('#fit-budget', tile.budget);
  await page.check(`#fit-${tile.want}`);
  const tab = await page.evaluate(({ budget, want }) => ({ count: document.getElementById('fit-count').innerText, shaded: document.querySelectorAll('#map .boro.is-fit').length, all: document.querySelectorAll('#map .boro').length,
    price: document.querySelector(`#fit-budget option[value="${budget}"]`).textContent, label: document.getElementById(`fit-${want}`).parentElement.innerText.trim() }), tile);
  const n = /^(\d+) of the (\d+) council areas in (.+) fit/.exec(tab.count) || [];
  ok(tile.fits > 1 && tile.fits === tab.shaded && tile.all === tab.all && tile.drawn && tile.said === `${n[1]} of the ${n[2]} council areas in ${n[3]} fit this search, shaded.` && Number(n[1]) === tile.fits,
    'the areas shaded and their count are what Find areas answers to the same search', JSON.stringify({ tile, tab }));
  ok(JSON.stringify(tile.chips) === JSON.stringify([tab.price, `Near ${tab.label}`]), 'and the choices shown are that search', JSON.stringify([tile.chips, tab.price, tab.label]));
  const api = await page.evaluate(async () => { const { exampleAnswer } = await import('/js/home-engine.mjs'); return { shown: document.getElementById('way-json').textContent, env: (await exampleAnswer()).env }; });
  let json = null;
  try { json = JSON.parse(api.shown); } catch { /* said below */ }
  ok(json && Object.keys(json.environment).length === 3 && Object.entries(json.environment).every(([k, v]) => api.env.environment[k] === v), "the API's answer is the example's own, as JSON", api.shown);
  ok(errors.length === 0, 'no script error', errors.join(' | '));
  await ctx.close();
}
// Bill's pick C (2026-12-10): the developer tile has its own label, an orange edge and more room above, on a computer and a phone.
for (const [width, height] of [[1366, 900], [390, 844]]) {
  const { ctx, page } = await visit({ width, height, motion: 'reduce' });
  await page.locator('#way-api').scrollIntoViewIfNeeded();
  const dev = await page.evaluate(() => {
    const t = document.getElementById('way-api');
    const cs = getComputedStyle(t);
    const label = t.querySelector('h3').previousElementSibling;
    const above = Math.max(...[...document.querySelectorAll('.ways > .way:not(.way-api)')].map((w) => w.getBoundingClientRect().bottom));
    return { label: label?.matches('.eyebrow') ? label.textContent : null, edges: ['Top', 'Right', 'Bottom', 'Left'].map((s) => `${cs[`border${s}Width`]} ${cs[`border${s}Color`]}`),
      room: Math.round(t.getBoundingClientRect().top - above) };
  });
  ok(dev.label === 'For developers' && dev.edges.every((e) => e === '2px rgb(242, 125, 38)') && dev.room >= 28,
    `${width}px: the developer tile is labelled, edged in orange and set lower`, JSON.stringify(dev));
  await ctx.close();
}
{
  const { ctx, page, errors } = await visit({ motion: 'reduce', csv: 'fail' });
  await page.locator('#way-json').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.getElementById('way-fit').hidden, null, { timeout: 10000 }).catch(() => {});
  const gone = await page.evaluate(() => ({ height: document.getElementById('way-fit').getBoundingClientRect().height, link: Boolean(document.querySelector('.way a[href="#find"]')) }));
  ok(gone.height === 0 && gone.link, 'with no council figures the tile keeps its words and link, and no empty box', JSON.stringify(gone));
  ok(errors.length === 0, 'no script error', errors.join(' | '));
  await ctx.close();
}

console.log('Words that can be read');
{
  // The labels are a list to every reader: WebKit drops a list's role under list-style: none and its items' under
  // display: contents, so the roles are said outright, by the script (html-validate refuses them in the markup).
  const { ctx, page } = await visit({ motion: 'reduce' });
  await page.locator('#apart').scrollIntoViewIfNeeded();
  const roles = await page.evaluate(() => {
    const list = document.querySelector('#apart .apart-labels');
    return { list: list?.getAttribute('role'), items: [...(list?.children || [])].map((li) => li.getAttribute('role')) };
  });
  ok(roles.list === 'list' && roles.items.length === 5 && roles.items.every((r) => r === 'listitem'), 'the labels say they are a list of five, whatever the browser', JSON.stringify(roles));
  await ctx.close();
}
{
  // The darkest the page's own picture gets behind each label, with the text hidden: the model's shadow falls behind one.
  const lum = (c) => { const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  for (const [width, height] of [[1366, 900], [844, 390], [390, 844]]) {
    const { ctx, page } = await visit({ width, height, motion: 'reduce' });
    await page.locator('#apart').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('#apart .apart-pic img')?.naturalWidth > 0 && document.querySelector('[data-apart="planes"] button'), null, { timeout: 10000 }).catch(() => {});
    const words = page.locator('.ap-key > b, .ap-key > span, .apart-foot > a, .apart-foot summary');
    const colours = await words.evaluateAll((all) => all.map((x) => getComputedStyle(x).color.match(/\d+/g).slice(0, 3).map(Number)));
    await page.addStyleTag({ content: '.apart-labels *, .apart-labels *::after, .apart-foot * { color: transparent !important; text-decoration-color: transparent !important } .apart-labels li::before, .ap-key::before { opacity: 0 !important }' });
    const worst = [];
    for (const [i, x] of (await words.all()).entries()) {
      const png = (await x.screenshot()).toString('base64');
      const dark = await page.evaluate(async (b64) => {
        const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode();
        const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }); const g = c.getContext('2d'); g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data; let min = [255, 255, 255];
        for (let k = 0; k < d.length; k += 4) if (d[k] + d[k + 1] + d[k + 2] < min[0] + min[1] + min[2]) min = [d[k], d[k + 1], d[k + 2]];
        return min;
      }, png);
      const [a, b] = [lum(dark), lum(colours[i])];
      worst.push(Number(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2)));
    }
    ok(worst.length === 12 && Math.min(...worst) >= 4.5, `${width}x${height}: every label's words and the credits at 4.5:1 on the darkest thing behind them`, JSON.stringify(worst));
    await ctx.close();
  }
  const { ctx, page } = await visit({ motion: 'reduce' });
  await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark', reducedMotion: 'reduce' });
  const edge = await page.evaluate(() => getComputedStyle(document.querySelector('.apart-labels > li'), '::before').borderTopColor);
  ok(edge === 'rgb(20, 20, 20)', "in a dark contrast theme the lines stay dark on the picture's own colours", edge);
  const said = await page.evaluate(() => getComputedStyle(document.querySelector('.apart-said')).display);
  ok(said !== 'none', 'the status line is in place before it has anything to say', said);
  await ctx.close();
}

console.log('A focus ring that can be seen');
{
  // Audit M-9 (2026-12-11): the ring on "NO₂ in the air" fell half on the model's pale shadow (52% of its pixels under 3:1
  // at 390, lowest 2.06), measured then on the still by a model of where the ring falls. Measured here on the page as
  // drawn: each figure focused, its words and lines hidden, the colours just outside and just inside its ring, along the
  // straight parts of its edges, against --focus (WCAG 1.4.11). The ring's own middle is read too: no ring, no pass. Its
  // first run found one more: at 1366 the open card's orange bar stood 2 px under its figure, inside the ring (1.48:1).
  const lum = (c) => { const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  for (const [width, height] of [[1366, 900], [844, 390], [390, 844]]) {
    const { ctx, page } = await visit({ width, height, motion: 'reduce' });
    await page.locator('#apart').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('#apart .apart-pic img')?.naturalWidth > 0 && document.querySelector('[data-apart="planes"] button'), null, { timeout: 10000 }).catch(() => {});
    await page.addStyleTag({ content: '.apart-labels *, .apart-labels *::after, .apart-foot * { color: transparent !important; text-decoration-color: transparent !important } .apart-labels li::before, .ap-key::before { opacity: 0 !important }' });
    const focus = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--focus').trim().match(/[0-9a-f]{2}/gi).map((h) => parseInt(h, 16)));
    const stage = page.locator('#apart .apart-stage');
    const rows = [];
    for (const key of await page.locator('button.ap-key').all()) {
      await key.focus();
      const g = await key.evaluate((k) => {
        const s = k.closest('.apart-stage').getBoundingClientRect();
        const r = k.getBoundingClientRect();
        const cs = getComputedStyle(k);
        return { name: k.getAttribute('aria-controls'), seen: k.matches(':focus-visible'), x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height, off: parseFloat(cs.outlineOffset), ring: parseFloat(cs.outlineWidth) };
      });
      const png = (await stage.screenshot()).toString('base64');
      const bands = await page.evaluate(async ([b64, k]) => {
        const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode();
        const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }); const gc = c.getContext('2d'); gc.drawImage(img, 0, 0);
        const d = gc.getImageData(0, 0, c.width, c.height).data;
        // The stage's own 1 px edge is left out: a figure at the card's side has its halo cut there (844 wide), where the
        // ring still stands on white on its inner side.
        const px = (x, y) => { const [i, j] = [Math.floor(x), Math.floor(y)]; if (i < 1 || j < 1 || i >= c.width - 1 || j >= c.height - 1) return null; const n = (j * c.width + i) * 4; return [d[n], d[n + 1], d[n + 2]]; };
        // The pixels at distance t outside the key's box (negative: inside), on its four straight edges, corners left out.
        const band = (t) => {
          const out = []; const [x0, y0, x1, y1] = [k.x - t, k.y - t, k.x + k.w + t, k.y + k.h + t]; const skip = 14;
          for (let x = x0 + skip; x <= x1 - skip; x++) out.push(px(x, y0), px(x, y1 - 0.01));
          for (let y = y0 + skip; y <= y1 - skip; y++) out.push(px(x0, y), px(x1 - 0.01, y));
          return out.filter(Boolean);
        };
        return { ring: band(k.off + k.ring / 2), outside: band(k.off + k.ring + 1.5), inside: band(k.off - 1.5) };
      }, [png, g]);
      const drawn = bands.ring.filter((p) => p.every((v, i) => Math.abs(v - focus[i]) <= 40)).length / bands.ring.length;
      const near = [...bands.outside, ...bands.inside].map((p) => ratio(p, focus));
      rows.push({ name: g.name, seen: g.seen, drawn: Number(drawn.toFixed(2)), low: Number(Math.min(...near).toFixed(2)), under: Number((near.filter((r) => r < 3).length / near.length).toFixed(2)) });
    }
    ok(rows.length === 4 && rows.every((r) => r.seen && r.drawn >= 0.9 && r.low >= 3), `${width}x${height}: every figure's focus ring is drawn, with 3:1 against what is either side of it`, JSON.stringify(rows));
    await ctx.close();
  }
}

console.log('Where the labels sit');
// Each layer's marker in the picture (1080 x 742, the render's labels.json at frame 100 less the 268 cropped off the top).
const MARKS = [139.2, 267.5, 408.1, 543.2, 651.4].map((y) => (y / 742) * 100);
const SPACING = '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}';
for (const [width, height] of [[1366, 900], [1024, 768], [932, 430], [844, 390], [568, 320], [430, 932], [390, 844], [360, 740], [320, 568]]) {
  const { ctx, page } = await visit({ width, height, motion: 'reduce' });
  await page.locator('#apart').scrollIntoViewIfNeeded();
  await planesIn(page);
  const measure = (open) => page.evaluate((name) => {
    for (const b of document.querySelectorAll('button.ap-key')) if ((b.getAttribute('aria-controls') === `apart-${name}`) !== (b.getAttribute('aria-expanded') === 'true')) b.click();
    const fig = document.getElementById('apart').getBoundingClientRect();
    const pic = document.querySelector('.apart-pic img').getBoundingClientRect();
    const wordsOf = (node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      const boxes = [...range.getClientRects()].filter((r) => r.width);
      return { top: Math.min(...boxes.map((r) => r.top)), bottom: Math.max(...boxes.map((r) => r.bottom)), left: Math.min(...boxes.map((r) => r.left)), right: Math.max(...boxes.map((r) => r.right)) };
    };
    const items = [...document.querySelectorAll('.apart-labels > li')];
    const boxes = items.map((li, i) => [`label ${i}`, wordsOf(li.querySelector('.ap-key')), i]);
    // What is open: its card where it is one, else its panel; and the three things in the foot.
    const at = items.findIndex((li) => li.classList.contains('is-open'));
    const more = items[at]?.querySelector('.ap-more');
    const card = more && (items[at].getClientRects().length ? items[at] : more).getBoundingClientRect();
    if (card) boxes.push(['what it opens', card, at], ['its words', wordsOf(more), at]);
    for (const x of document.querySelectorAll('.apart-foot > button, .apart-foot > a, .apart-foot summary')) boxes.push([x.textContent, x.getBoundingClientRect(), x.textContent]);
    const clash = [];
    for (let i = 0; i < boxes.length; i += 1) for (let j = i + 1; j < boxes.length; j += 1) {
      const [[a, p, own], [b, q, its]] = [boxes[i], boxes[j]];
      if (own === its) continue;
      const dy = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
      const dx = Math.min(p.right, q.right) - Math.max(p.left, q.left);
      if (dy > 1.5 && dx > 1) clash.push([a, b, Math.round(dy)]);
    }
    const lines = items.map((li) => {
      const host = getComputedStyle(li, '::before').content !== 'none' ? li : li.querySelector('.ap-key');
      const line = getComputedStyle(host, '::before');
      return line.content === 'none' ? null : host.getBoundingClientRect().top + host.clientTop + parseFloat(line.top);
    });
    const spill = more ? [...more.querySelectorAll('*')].filter((x) => x.getBoundingClientRect().right > card.right + 0.5).length : 0;
    return { open: at, clash, spill, off: Math.round(Math.max(...boxes.map(([, r]) => r.right)) - fig.right), over: Math.round(Math.max(fig.top - Math.min(...boxes.map(([, r]) => r.top)), Math.max(...boxes.map(([, r]) => r.bottom)) - fig.bottom)),
      lines: lines.filter((y) => y !== null).length, at: lines.map((y) => (y === null ? null : ((y - pic.top) / pic.height) * 100)), px: pic.height / 100, page: document.documentElement.scrollWidth - innerWidth };
  }, open);
  const LAYERS = ['aircraft', 'road', 'air', 'planes'];
  const all = async () => { const out = []; for (const l of LAYERS) out.push(await measure(l)); return out; };
  const bad = (m) => m.open < 0 || m.clash.length || m.spill || m.off >= 0 || m.over >= 0 || m.page > 0;
  const drift = (m) => Math.max(...m.at.map((v, i) => Math.abs(v - MARKS[i]) * m.px));
  const each = await all();
  ok(!each.some(bad), `${width}x${height}: each layer open in turn, nothing over anything else or off the card`, JSON.stringify(each.filter(bad)));
  if (width > 375) {
    ok(each.every((m) => m.lines === 5 && drift(m) < 5), `${width}x${height}: every label's line meets its own layer, whichever is open`, JSON.stringify(each.map((m) => [m.lines, drift(m).toFixed(1)])));
  } else {
    ok(each.every((m) => m.lines === 0 || drift(m) < 7), `${width}x${height}: labels under the picture, or on their layers`, JSON.stringify(each.map((m) => [m.lines, m.lines && drift(m).toFixed(1)])));
  }
  await page.addStyleTag({ content: SPACING });
  const spaced = await all();
  ok(!spaced.some(bad), `${width}x${height}: nothing over anything else under WCAG 1.4.12's text spacing`, JSON.stringify(spaced.filter(bad)));
  await ctx.close();
}

console.log('The short films');
{
  // The shelf below Beyond one street (Bill's pick, 2026-12-19; layout B of Stitch's three, 2026-12-22). What each card says
  // is tests/test_film_shelf.py; here, what a browser draws and asks for, and what a press counts as.
  for (const [width, height, across] of [[1366, 900, 3], [900, 700, 3], [844, 390, 3], [560, 800, 3], [390, 844, 1], [320, 568, 1]]) {
    const { ctx, page, errors } = await visit({ width, height, motion: 'reduce' });
    const asked = [];
    page.on('request', (r) => { if (!r.url().startsWith(`http://127.0.0.1:${PORT}/`)) asked.push(r.url()); });
    await page.locator('#films').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => { const all = [...document.querySelectorAll('#films img')]; return all.length === 3 && all.every((i) => i.complete && i.naturalWidth === 480); }, null, { timeout: 10000 }).catch(() => {});
    const read = () => page.evaluate(() => {
      const box = (el) => el.getBoundingClientRect();
      const inside = (a, b) => a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5;
      const cards = [...document.querySelectorAll('#films .film-list a')];
      const wrong = [];
      for (const a of cards) {
        const [pic, time, tag, title] = ['img', '.film-time', '.film-tag', '.film-title'].map((q) => box(a.querySelector(q)));
        const name = a.dataset.short;
        if (a.querySelector('img').naturalWidth !== 480) wrong.push(`${name}: no poster`);
        if (Math.abs(pic.width / pic.height - 1) > 0.02) wrong.push(`${name}: poster stretched`);
        if (!inside(time, pic)) wrong.push(`${name}: its length leaves the poster`);
        if (![pic, tag, title].every((r) => inside(r, box(a)))) wrong.push(`${name}: something leaves its card`);
        if (a.querySelector('.film-title').scrollWidth > a.querySelector('.film-title').clientWidth + 1 && getComputedStyle(a.querySelector('.film-title')).display !== 'inline') wrong.push(`${name}: a title is cut`);
        if (tag.bottom > title.top + 0.5) wrong.push(`${name}: its topic lies on its title`);
      }
      const tops = new Set(cards.map((a) => Math.round(box(a).top)));
      const head = box(document.getElementById('films-h'));
      // The button: under the films, or, beside them, under the heading, the pair in the middle of the films' height.
      const [pill, list, top] = ['.pill', '.film-list', '.eyebrow'].map((q) => box(document.querySelector(`#films ${q}`)));
      const beside = head.right <= box(cards[0]).left;
      if (beside ? pill.top < head.bottom || pill.right > list.left : pill.top < list.bottom) wrong.push('the button is out of its place');
      if (beside && Math.abs((top.top + pill.bottom) - (list.top + list.bottom)) / 2 > 12) wrong.push('the heading and its button sit off centre');
      return { cards: cards.length, across: tops.size === 1 ? cards.length : 1, beside, wrong, page: document.documentElement.scrollWidth - innerWidth };
    });
    const seen = await read();
    ok(seen.cards === 3 && seen.across === across && seen.beside === (width >= 900) && !seen.wrong.length && seen.page <= 0,
      `${width}x${height}: three pictures, ${across === 3 ? 'side by side' : 'in rows'}, each with its length and words`, JSON.stringify(seen));
    await page.addStyleTag({ content: '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}' });
    const spaced = await read();
    ok(!spaced.wrong.length && spaced.page <= 0, `${width}x${height}: the same under WCAG 1.4.12's text spacing`, JSON.stringify(spaced));
    ok(!asked.some((u) => /youtu|ytimg|googlevideo/.test(u)) && errors.length === 0, `${width}x${height}: nothing is asked of YouTube before a press`, JSON.stringify([asked, errors]));
    await ctx.close();
  }
  const { ctx, page } = await visit({ motion: 'reduce' });
  await page.evaluate(() => {
    window.__gc = [];
    window.goatcounter = Object.assign(window.goatcounter || {}, { count: (v) => window.__gc.push(v.path) });
    document.addEventListener('click', (e) => e.preventDefault(), true); // counted, and the page stays
  });
  for (const press of ['[data-short="runways"]', '[data-short="runways"]', '[data-short="noise-map"]', '[data-short="clay"]', '.pill']) await page.locator(`#films ${press}`).click();
  await page.waitForFunction(() => window.__gc.length >= 5, null, { timeout: 5000 }).catch(() => {});
  const counted = await page.evaluate(() => window.__gc);
  ok(JSON.stringify([...counted].sort()) === JSON.stringify(['event/front-engaged', 'event/front-film-clay', 'event/front-film-noise-map', 'event/front-film-runways', 'event/home-youtube']),
    'each film counts once, by its name; the channel counts as the footer\'s does', JSON.stringify(counted));
  await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark', reducedMotion: 'reduce' });
  const badge = await page.evaluate(() => { const c = getComputedStyle(document.querySelector('.film-time')); return [c.color, c.backgroundColor]; });
  ok(JSON.stringify(badge) === JSON.stringify(['rgb(255, 255, 255)', 'rgb(20, 20, 20)']), 'in a contrast theme a film\'s length keeps its own colours on the picture', JSON.stringify(badge));
  await ctx.close();
}

await browser.close();
server.close();
console.log(`${failed ? 'FAIL' : 'PASS'}: ${passed} of ${passed + failed} checks`);
process.exit(failed ? 1 : 0);
