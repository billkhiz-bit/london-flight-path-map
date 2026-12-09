/**
 * Render the link-preview picture for the Bay Area page: bay-area/share.png.
 *
 *   node scripts/render_bay_area_share.mjs
 *
 * A link posted without a picture is a line of grey text, and this page exists
 * to be posted. The card is the page's OWN map (the same SVG, cut to the three
 * airports) beside its title, so it cannot show a route the page does not.
 *
 * Re-run after `build_bay_area_page.py --write` changes the map (a new FAA
 * cycle that moves a route, a new noise edition). Nothing checks the picture
 * against the page: a browser's rendering is not reproducible byte for byte,
 * so a gate on it would red on a font update. It is a picture of the map, and
 * the page beside it is what is gated.
 *
 * 1200x630 is the size link previews are cut to.
 */
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const ROOT = resolve('.');
const OUT = join(ROOT, 'bay-area', 'share.png');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' };

if (!existsSync(join(ROOT, 'bay-area', 'index.html'))) {
  console.error('bay-area/index.html not found - run from the repo root, after build_bay_area_page.py --write.');
  process.exit(1);
}

const server = createServer((req, res) => {
  const path = decodeURIComponent(req.url.split('?')[0]);
  const file = join(ROOT, path.endsWith('/') ? `${path}index.html` : path);
  if (!file.startsWith(ROOT) || !existsSync(file) || statSync(file).isDirectory()) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
  createReadStream(file).pipe(res);
});
// Chromium refuses a few ports outright (net::ERR_UNSAFE_PORT), and this PC's Windows hands out ephemeral ports from
// 1024, so `listen(0)` can land on one (preflight went red on 1720 in build_area_route_crossings.mjs, 2026-11-30).
const UNSAFE_PORTS = new Set([1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080]);
for (;;) {
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  if (!UNSAFE_PORTS.has(server.address().port)) break;
  await new Promise((ok) => server.close(ok));
}
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
  // A render must not count as a visit. js/count.mjs already sends nothing from 127.0.0.1;
  // the counting host is aborted too, so that stays true whatever the module decides.
  await page.route('**/cubitt33.goatcounter.com/**', (r) => r.abort());
  await page.goto(`${base}/bay-area/index.html`, { waitUntil: 'networkidle' });
  const drawn = await page.evaluate(() => {
    const svg = document.querySelector('svg.map');
    const [, , w] = svg.getAttribute('viewBox').split(' ').map(Number);
    // The three airports and the cities between them: map units 95 to 690 down
    // the page, and everything east of the open ocean.
    const top = 95;
    const scale = 630 / (690 - top);
    const card = document.createElement('div');
    card.id = 'card';
    card.innerHTML = `
      <div class="words">
        <p class="brand">UNDERFLIGHT</p>
        <p class="title">Which Bay Area cities are under a flight path?</p>
        <p class="sub">The FAA's published routes for SFO, Oakland and San Jose, over 50 cities, with the federal aircraft noise map.</p>
        <p class="where">underflight.app/bay-area</p>
      </div>
      <div class="mapbox"></div>`;
    const box = card.querySelector('.mapbox');
    svg.removeAttribute('class');
    svg.classList.add('map');
    svg.style.cssText = `position:absolute;width:${w * scale}px;height:auto;top:${-top * scale}px;right:0;border:0`;
    box.append(svg);
    document.body.replaceChildren(card);
    const style = document.createElement('style');
    style.textContent = `
      body { margin:0; background:#e4e3e0; }
      #card { width:1200px; height:630px; display:flex; font-family:'Inter',system-ui,sans-serif; color:#141414; }
      .words { width:330px; padding:44px 28px 36px 40px; display:flex; flex-direction:column; }
      .brand { font:500 13px 'JetBrains Mono',ui-monospace,monospace; letter-spacing:3px; margin:0 0 36px; }
      .title { font-size:38px; font-weight:700; line-height:1.08; letter-spacing:-0.02em; margin:0 0 18px; }
      .sub { font-size:17px; line-height:1.4; color:#55554f; margin:0; }
      .where { font:500 14px 'JetBrains Mono',ui-monospace,monospace; margin:auto 0 0; }
      .mapbox { position:relative; flex:1; overflow:hidden; border-left:1px solid #141414; }`;
    document.head.append(style);
    return { width: w * scale };
  });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT, clip: { x: 0, y: 0, width: 1200, height: 630 } });
  console.log(`wrote bay-area/share.png (map drawn ${Math.round(drawn.width)} px wide)`);
} finally {
  await browser.close();
  server.close();
}
