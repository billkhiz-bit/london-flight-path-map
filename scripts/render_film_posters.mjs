// The front page's short films, one picture each, drawn in the site's own colours (Bill's pick, 2026-12-22: the films'
// YouTube covers read as another website on this page). Each shows its film's point; the title beside it says the words.
//
//   node scripts/render_film_posters.mjs home/films/v2     writes <film>.webp there, 480 x 480
//
// Once a picture has gone live a changed one needs a new folder: they are served as immutable (Makefile, home-deploy). So
// a folder that already holds one is refused, home/films/v1, the live one, with it (audit M-8, 2026-12-26).
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.argv[2] || join(ROOT, 'home', 'films', 'v1');
const FILMS = { '9IJ9PDAZ5kM': 'noise', PEEYjj1kbsk: 'runways', YbIACtK644s: 'clay' };
const held = Object.keys(FILMS).filter((film) => existsSync(join(OUT, `${film}.webp`)));
if (held.length) {
  console.error(`${OUT} already holds ${held.join(', ')}. A picture that has gone live is never written over: name a new folder, e.g. home/films/v2.`);
  process.exit(1);
}
// Asked for only now, so the refusal needs no browser installed.
const { chromium } = await import('@playwright/test');

/** Runs in the page: draws one picture and gives it back as an SVG string. */
function draw(which, boroughs) {
  const INK = '#141414', ORANGE = '#f27d26', LAND = '#faf9f6', EDGE = '#8f8e88', WATER = '#dbe4e8', SOIL = '#d99a68', CRUST = '#8a5a34';
  const PLANE = 'M0,-22 C3,-22 4,-16 4,-10 L4,-2 L24,8 L24,13 L4,7 L3,17 L10,22 L10,25 L0,23 L-10,25 L-10,22 L-3,17 L-4,7 L-24,13 L-24,8 L-4,-2 L-4,-10 C-4,-16 -3,-22 0,-22 Z';
  const PIN = 'M0,0 C-10,-26 -34,-42 -34,-70 A34,34 0 1 1 34,-70 C34,-42 10,-26 0,0 Z';
  const el = (parent, name, attrs, text) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (text) e.textContent = text;
    parent.appendChild(e);
    return e;
  };
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const ground = (top, fill) => {
    for (const [k, v] of [['xmlns', 'http://www.w3.org/2000/svg'], ['width', 480], ['height', 480], ['viewBox', `0 ${top} 480 480`]]) svg.setAttribute(k, v);
    el(svg, 'rect', { y: top, width: 480, height: 480, fill });
  };
  const plane = (x, y, size) => el(svg, 'path', { d: PLANE, fill: INK, stroke: '#fff', 'stroke-width': 3, 'paint-order': 'stroke', transform: `translate(${x},${y}) rotate(-90) scale(${size})` });

  if (which === 'noise') {
    // Heathrow's 55 dB Lden line in 2021 inside 2025's: 75.6 and 142.4 km2 (CAA ERCD 2201 and 2601), the areas to one
    // scale. The shape is simplified, as in the film, so no street or borough is drawn for it to be read against.
    ground(55, LAND);
    const KM = 29, x0 = 92, y0 = 300;
    const line = (area, attrs) => {
      const b = Math.sqrt(area / (3 * Math.PI)) * KM; // an oval three times as long as it is wide
      const at = (i) => {
        const t = (i / 120) * 2 * Math.PI, k = 1 + 0.035 * Math.sin(3 * t + 1) + 0.02 * Math.sin(7 * t);
        return `${(x0 + 3 * b * k * Math.cos(t)).toFixed(1)},${(y0 + b * k * Math.sin(t)).toFixed(1)}`;
      };
      el(svg, 'path', { d: `M${Array.from({ length: 121 }, (_, i) => at(i)).join('L')}Z`, ...attrs });
      return b;
    };
    const outer = line(142.4, { fill: '#fbd9bd', stroke: ORANGE, 'stroke-width': 7 });
    line(75.6, { fill: '#f8c59b', stroke: INK, 'stroke-width': 4, 'stroke-dasharray': '12 9' });
    for (const side of [-20, 20]) el(svg, 'line', { x1: x0 - 54, x2: x0 + 54, y1: y0 + side, y2: y0 + side, stroke: INK, 'stroke-width': 10 });
    plane(x0 + 165, y0 - 20, 1.15);
    const year = (x, y, text, fill) => el(svg, 'text', { x, y, fill, 'font-family': 'Geist', 'font-size': 34, 'font-weight': 600, 'letter-spacing': '-0.02em' }, text);
    year(150, y0 - outer - 22, '2025', '#a85416');
    year(164, y0 + 48, '2021', INK);
    // A home outside the old line and inside the new one.
    const home = [x0 + 305, y0 + 8];
    el(svg, 'ellipse', { cx: home[0] + 2, cy: home[1] + 1, rx: 16, ry: 5, fill: 'rgba(20,20,20,0.25)' });
    el(svg, 'path', { d: PIN, fill: INK, stroke: '#fff', 'stroke-width': 6, transform: `translate(${home}) scale(0.65)` });
    el(svg, 'circle', { cx: home[0], cy: home[1] - 45.5, r: 9, fill: '#fff' });
  }

  if (which === 'runways') {
    // The council areas as the map draws them, and Heathrow's two approaches on a westerly day at 3 pm: the northern one
    // in use, the southern one resting. Straight lines from each runway's end, not the published routes.
    ground(45, WATER);
    const KM = 21, HEATHROW = [-0.4543, 51.4713], kmLon = 111.32 * Math.cos((HEATHROW[1] * Math.PI) / 180), kmLat = 111.2;
    const at = ([lon, lat]) => [84 + (lon - HEATHROW[0]) * kmLon * KM, 250 - (lat - HEATHROW[1]) * kmLat * KM];
    for (const { geometry } of boroughs.features) {
      for (const polygon of geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates) {
        for (const ring of polygon) el(svg, 'path', { d: `M${ring.map((c) => at(c).map((n) => n.toFixed(1)).join(',')).join('L')}Z`, fill: LAND, stroke: EDGE, 'stroke-width': 1.6 });
      }
    }
    const approach = (lat, attrs) => {
      const [x, y] = at([-0.4332, lat]);
      el(svg, 'line', { x1: x, x2: 480, y1: y, y2: y, ...attrs });
      el(svg, 'line', { x1: x - 76, x2: x, y1: y, y2: y, stroke: INK, 'stroke-width': 9 });
      return y;
    };
    approach(51.46495, { stroke: INK, 'stroke-width': 4, 'stroke-dasharray': '3 10', 'stroke-linecap': 'round' });
    const north = approach(51.4777, { stroke: ORANGE, 'stroke-width': 8 });
    for (const x of [190, 290, 390]) plane(x, north, 1.05);
    const cx = 386, cy = 424, r = 78; // clear of the film's length, bottom left
    el(svg, 'circle', { cx, cy, r, fill: '#fff', stroke: INK, 'stroke-width': 7 });
    for (let h = 0; h < 12; h++) {
      const t = (h * Math.PI) / 6, inner = r - (h % 3 ? 15 : 22), outer = r - 9;
      el(svg, 'line', { x1: cx + inner * Math.sin(t), y1: cy - inner * Math.cos(t), x2: cx + outer * Math.sin(t), y2: cy - outer * Math.cos(t), stroke: INK, 'stroke-width': h % 3 ? 3 : 5 });
    }
    el(svg, 'line', { x1: cx, y1: cy, x2: cx + 44, y2: cy, stroke: INK, 'stroke-width': 9, 'stroke-linecap': 'round' });
    el(svg, 'line', { x1: cx, y1: cy, x2: cx, y2: cy - 58, stroke: ORANGE, 'stroke-width': 6, 'stroke-linecap': 'round' });
    el(svg, 'circle', { cx, cy, r: 8, fill: INK });
  }

  if (which === 'clay') {
    // Dry clay shrinks from under one end of a house, and the wall there cracks.
    ground(62, WATER);
    const y0 = 356;
    el(svg, 'rect', { y: y0, width: 480, height: 200, fill: SOIL });
    el(svg, 'rect', { y: y0, width: 480, height: 12, fill: CRUST });
    el(svg, 'path', { d: `M252,${y0} H410 Q352,${y0 + 58} 252,${y0 + 34} Z`, fill: LAND });
    for (const d of [`M70,${y0 + 12} l10,44 l-12,30 l14,46`, `M160,${y0 + 12} l-8,36 l12,30`, `M300,${y0 + 62} l12,34 l-10,28 l12,40`, `M430,${y0 + 12} l-10,50 l12,34 l-8,38`]) {
      el(svg, 'path', { d, fill: 'none', stroke: CRUST, 'stroke-width': 4, 'stroke-linejoin': 'round' });
    }
    const house = el(svg, 'g', { transform: `translate(98,${y0}) rotate(5)`, stroke: INK });
    el(house, 'rect', { y: -170, width: 272, height: 170, fill: LAND, 'stroke-width': 6 });
    el(house, 'path', { d: 'M-24,-170 L136,-268 L296,-170 Z', fill: ORANGE, 'stroke-width': 6, 'stroke-linejoin': 'round' });
    for (const x of [30, 150]) el(house, 'rect', { x, y: -138, width: 54, height: 46, fill: WATER, 'stroke-width': 5 });
    el(house, 'rect', { x: 88, y: -82, width: 46, height: 82, fill: INK });
    el(house, 'rect', { x: -8, y: -4, width: 288, height: 14, fill: INK });
    el(house, 'path', { d: 'M236,-168 l-16,34 l22,26 l-20,34 l20,28 l-14,44', fill: 'none', 'stroke-width': 8 });
  }
  document.body.replaceChildren(svg);
}

/** Runs in the page: a PNG as a lossy WebP. */
async function toWebp(png) {
  const image = new Image();
  image.src = png;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  canvas.getContext('2d', { alpha: false }).drawImage(image, 0, 0);
  return canvas.toDataURL('image/webp', 0.9);
}

/** The picture alone, without the colour profile Chromium adds: it is sRGB, which is what a browser takes an unmarked one for. */
function pictureOnly(webp) {
  for (let at = 12; at < webp.length; at += 8 + webp.readUInt32LE(at + 4) + (webp.readUInt32LE(at + 4) % 2)) {
    if (webp.toString('latin1', at, at + 4) !== 'VP8 ') continue;
    const size = webp.readUInt32LE(at + 4), chunk = webp.subarray(at, at + 8 + size + (size % 2)), head = Buffer.from('RIFF....WEBP', 'latin1');
    head.writeUInt32LE(4 + chunk.length, 4);
    return Buffer.concat([head, chunk]);
  }
  throw new Error('no lossy picture in what the browser made');
}

const font = (await readFile(join(ROOT, 'fonts', 'geist.woff2'))).toString('base64');
const boroughs = JSON.parse(await readFile(join(ROOT, 'data', 'london-boroughs.json'), 'utf8'));
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 480 } });
  await page.setContent(`<!doctype html><style>@font-face{font-family:Geist;font-weight:100 900;src:url(data:font/woff2;base64,${font}) format('woff2')}body{margin:0}svg{display:block}</style>`);
  await page.evaluate(() => document.fonts.load('600 34px Geist'));
  for (const [film, which] of Object.entries(FILMS)) {
    await page.evaluate(`(${draw})(${JSON.stringify(which)}, ${which === 'runways' ? JSON.stringify(boroughs) : 'null'})`);
    const png = await page.screenshot();
    const webp = pictureOnly(Buffer.from((await page.evaluate(toWebp, `data:image/png;base64,${png.toString('base64')}`)).split(',')[1], 'base64'));
    await writeFile(join(OUT, `${film}.webp`), webp);
    console.log(`${film}.webp  ${which}  ${webp.length} bytes`);
  }
} finally {
  await browser.close();
}
