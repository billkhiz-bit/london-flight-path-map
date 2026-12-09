/**
 * Render the site's link-preview picture, preview.png (1200 x 630): the one every hand-written page's
 * og:image and twitter:image name.
 *
 *   node scripts/render_preview_png.mjs
 *
 * Nothing made it until the rename (2026-12): it was drawn once with the old name and web address in its
 * left panel. This redraws that panel from the words below, in the site's own fonts (fonts/), and keeps the
 * London map on the right exactly as it is, read from the current preview.png, so a run changes the words
 * and nothing else. The mark at the top left is read from the same place. The words keep the site's wording
 * rules: never the whole product as "open government data" (the old panel said so).
 */
import { chromium } from '@playwright/test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(ROOT, 'preview.png');

const BRAND = 'UNDERFLIGHT';
const HEADLINE = ['How noisy is', '<span class="o">your</span>', 'postcode?'];
const BODY = 'Aircraft noise, road noise, air quality and flood risk for any covered postcode. '
  + 'Free, from official public data.';
const ADDRESS = 'UNDERFLIGHT.APP';

const PANEL = 440;        // the map starts here; everything left of it is redrawn
const BRAND_MAX = 290;    // the name shrinks to fit beside the mark, never past the panel's edge

const url = (p) => pathToFileURL(join(ROOT, p)).href;
const html = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><style>
@font-face { font-family: 'Geist'; font-weight: 300 700; src: url('${url('fonts/geist.woff2')}') format('woff2'); }
@font-face { font-family: 'Geist Mono'; font-weight: 400 500; src: url('${url('fonts/geist-mono.woff2')}') format('woff2'); }
@font-face { font-family: 'Inter'; font-weight: 300 600; src: url('${url('fonts/inter.woff2')}') format('woff2'); }
html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; }
body { background: url('${url('preview.png')}') 0 0 / 1200px 630px no-repeat; }
.panel { position: absolute; left: 0; top: 0; width: ${PANEL}px; height: 630px; background: #101a2e; }
.mark { position: absolute; left: 50px; top: 58px; width: 52px; height: 52px;
  background: url('${url('preview.png')}') -50px -58px / 1200px 630px no-repeat; }
.brand { position: absolute; left: 121px; top: 58px; height: 52px; display: flex; align-items: center;
  font: 700 40px/1 'Geist', sans-serif; letter-spacing: 0.04em; color: #fff; white-space: nowrap; }
h1 { position: absolute; left: 48px; top: 160px; margin: 0; width: 360px;
  font: 700 45px/49.5px 'Geist', sans-serif; letter-spacing: -0.01em; color: #fff; }
h1 .o { color: #f27d26; }
p { position: absolute; left: 48px; top: 335px; margin: 0; width: 350px;
  font: 400 19px/29.3px 'Inter', sans-serif; color: #c9d1e0; }
.where { top: 551px; width: auto; font: 500 17.5px/1 'Geist Mono', monospace; letter-spacing: 0.1em; color: #f27d26; }
</style></head><body>
<div class="panel"><div class="mark"></div><div class="brand">${BRAND}</div>
<h1>${HEADLINE.join('<br>')}</h1><p>${BODY}</p><p class="where">${ADDRESS}</p></div>
</body></html>`;

const dir = mkdtempSync(join(tmpdir(), 'preview-'));
const page_file = join(dir, 'preview.html');
writeFileSync(page_file, html, 'utf8');
const browser = await chromium.launch();
let shot;
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(page_file).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const width = await page.evaluate((max) => {
    const el = document.querySelector('.brand');
    let size = 40;
    while (el.scrollWidth > max && size > 24) el.style.fontSize = `${--size}px`;
    return el.scrollWidth;
  }, BRAND_MAX);
  const fonts = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').length);
  if (fonts < 3) throw new Error(`only ${fonts} of the 3 fonts loaded: the picture would fall back to a system font`);
  shot = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: 1200, height: 630 } });
  console.log(`name ${width} px wide (at most ${BRAND_MAX})`);
} finally {
  await browser.close();
  rmSync(dir, { recursive: true, force: true });
}
writeFileSync(OUT, shot);
console.log(`wrote ${OUT}`);
