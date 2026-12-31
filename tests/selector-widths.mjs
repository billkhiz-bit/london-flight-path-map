/**
 * The country tier and the city chips are independently absolute-positioned, so
 * every responsive override that moves one must move the other. It did not, and
 * between 901px and 1366px the chips rendered on top of the tabs — visible in no
 * screenshot taken at 1440px.
 *
 * On a computer both are a menu since 2026-12-31 (tests/clear-map.mjs), so the
 * widths here are a tablet's and a phone's on its side, and one computer's to
 * hold that neither row is drawn there.
 *
 * Asserts they never overlap at any width, and that the tier is the topmost
 * element at its own coordinates.
 *
 *   node tests/selector-widths.mjs   (expects a server on :8920)
 */
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const ROOT = process.cwd();
const PORT = 8922;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  const p = join(ROOT, normalize(decodeURIComponent(req.url.split('?')[0]) === '/' ? '/index.html' : decodeURIComponent(req.url.split('?')[0])));
  if (!p.startsWith(ROOT)) return res.writeHead(403).end();
  try {
    // Read before writing the header - see the note in locator-verify.mjs.
    // Same copied server, same bug: a missing file killed the harness with
    // ERR_HTTP_HEADERS_SENT instead of serving a 404.
    const body = await readFile(p);
    res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const browser = await chromium.launch();
let fail = 0;
// Widths chosen to straddle every breakpoint boundary in the file.
for (const [w, h] of [[901, 800], [900, 800], [768, 1024], [640, 960], [540, 900], [915, 412], [844, 390], [568, 320]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(700);
  const r = await page.evaluate(() => {
    const c = document.getElementById('country-selector');
    const s = document.getElementById('city-selector');
    const cb = c.getBoundingClientRect();
    const sb = s.getBoundingClientRect();
    const hit = document.elementFromPoint(cb.x + 6, cb.y + cb.height / 2);
    const chips = [...s.querySelectorAll('.city-btn')];
    return {
      cy: Math.round(cb.y), sy: Math.round(sb.y),
      overlap: !(cb.bottom <= sb.top || sb.bottom <= cb.top),
      covered: !(hit && (hit.closest('#country-selector') !== null)),
      chips: chips.length,
      drawn: cb.width > 0 || sb.width > 0,
    };
  });
  const computer = w > 900 && h > 500;
  const ok = computer ? !r.drawn : !r.overlap && !r.covered && r.chips >= 10;
  if (!ok) fail++;
  console.log(
    `${`${w}x${h}`.padStart(9)}  ` +
      (computer ? `neither row drawn: ${!r.drawn}` : `country=${String(r.cy).padStart(3)} chips=${String(r.sy).padStart(3)} n=${r.chips}`) +
      `  ${ok ? 'OK' : 'FAIL' + (r.overlap ? ' overlap' : '') + (r.covered ? ' covered' : '')}`
  );
  await page.close();
}
await browser.close();
server.close();
console.log(`\nRESULT: ${fail === 0 ? 'PASS' : 'FAIL'}`);
process.exit(fail === 0 ? 0 : 1);
