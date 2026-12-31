// Does the map fit the box it is drawn in?
//
// WHY THIS EXISTS. On 2026-08-24 every city was measured to be drawing part of
// its geography OUTSIDE the map's own SVG box on every phone - London worst at
// 40.9% off-screen at 320x568, with Heathrow 140px past the left edge, and even
// the best case (Leicester) losing 8.1%. Boroughs on a region's flanks could
// not be seen or tapped. In landscape it was the other axis: 28.4% clipped off
// the top and bottom at 844x390.
//
// EVERY GATE IN THE SUITE PASSED THROUGHOUT. tests/responsive.mjs asks four
// questions - does the DOCUMENT overflow, and is a CONTROL past the edge,
// covered, or clipped above. An SVG path drawn outside its own SVG box is none
// of those: the document does not scroll, and a borough is not a control.
// tests/city-switch.mjs counts outlines, and the count is right whether or not
// you can see them. So the defect was invisible to the whole suite while being
// the first thing a phone user would notice.
//
// WHAT IT ASSERTS. For every city at every viewport, the union bounding box of
// the drawn paths must lie inside the SVG box. It reads the geometry back out
// of getBBox() rather than recomputing the projection, so it cannot agree with
// the fix's own arithmetic - the expectation does not come from the code under
// test.
//
// It also asserts a LOWER bound. Clipping is trivially avoidable by drawing the
// map tiny, so a fit that leaves the geography under a floor of the box is a
// failure too. Both directions were proven red before this was trusted:
// restoring the old constant fails the upper bound at every phone, and halving
// the fitted scale fails the lower one.
//
//   node tests/map-fit.mjs [baseUrl]

import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toCity } from './to-city.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8931;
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

// Portrait phones, a landscape phone, the breakpoint boundary, and desktop.
// LANDSCAPE IS NOT OPTIONAL HERE: it was the only viewport where the old code
// took the desktop branch, so it failed in the vertical axis while every
// portrait phone failed in the horizontal one. A suite of portraits alone would
// have called that fixed.
const VIEWPORTS = [
  [320, 568, 'iPhone SE, smallest in use'],
  [375, 667, 'iPhone 8 / SE2'],
  [390, 844, 'iPhone 14'],
  [414, 896, 'iPhone 11 Pro Max'],
  [430, 932, 'iPhone 15 Pro Max'],
  [844, 390, 'iPhone 14 LANDSCAPE'],
  // Wide but short (audit 2026-10-16 I-5): over 900 px wide, so it got the desktop layout and 23 of London's
  // 33 area centres lay under its chips, legend and layer buttons. The phone layout covers it now.
  [915, 412, 'phone on its side, wide'],
  [768, 1024, 'iPad portrait'],
  [1366, 768, 'commonest laptop'],
  [1440, 900, 'desktop'],
];

// The geography must fill at least this share of the axis that binds. Without
// it, "nothing is clipped" is satisfiable by drawing nothing.
const MIN_FILL = 0.4;
// A phone up to 480 wide fits the city's own outline to its width (2026-12-31); tests/clear-map.mjs holds that more finely.
const MIN_FILL_UPRIGHT = 0.71;

const server = createServer(async (req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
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
const BASE = process.argv[2] || `http://127.0.0.1:${PORT}/`;

function measure() {
  const svg = document.getElementById('map-svg');
  if (!svg) return { error: 'no #map-svg' };
  const box = svg.getBoundingClientRect();
  const visible = (p) => {
    try {
      return p.getBBox().width > 0;
    } catch {
      return false;
    }
  };
  // CORRIDORS ARE NOT GEOGRAPHY (v5.3, 2026-09-26). Since the London corridors
  // were derived from the UK AIP, departures run 20 km along track and leave
  // the frame to the west, exactly as the aircraft do - and this union counted
  // that as the map spilling (13-18 px at desktop widths) while every borough
  // fitted. They are measured separately below under their own rule.
  const corridorEls = [...svg.querySelectorAll('path[data-flight]')].filter(visible);
  const corridors = corridorEls.map((p) => {
    const len = p.getTotalLength();
    const a = p.getPointAtLength(0);
    const z = p.getPointAtLength(len);
    // How far its end is from the city's nearest airport: some Bay Area arrivals are pieces of an FAA route that end at a
    // waypoint, one of them 20 km out at sea.
    const end = projection.invert([z.x, z.y]);
    const km = Math.min(...cityOf(currentCity).airports().map((x) => d3.geoDistance(end, x.coords) * 6371));
    return { type: p.getAttribute('data-flight'), start: [a.x, a.y], end: [z.x, z.y], len, km };
  });
  // Nor is what we cover (2026-12-31): a line round all 13 of our UK city regions on every city's map, and a fade over
  // everything outside it, drawn past every edge on purpose. By name, so any other new path still counts.
  const drawn = [...svg.querySelectorAll('path:not([data-flight])')].filter((p) => !p.closest('.layer-uncovered, .layer-coverage') && visible(p));
  if (!drawn.length) return { error: 'no geography drawn' };
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of drawn) {
    const b = p.getBBox();
    x0 = Math.min(x0, b.x);
    y0 = Math.min(y0, b.y);
    x1 = Math.max(x1, b.x + b.width);
    y1 = Math.max(y1, b.y + b.height);
  }
  // THE VISIBLE BAND, read from the clip the page APPLIED (2026-10-16, audit I-4). On a phone the map is
  // clipped to the band the chrome leaves clear, so geography above the clip's top is not on screen even
  // though it is inside the SVG box, and the size floor is owed to the band, not to the box.
  const clip = getComputedStyle(svg).clipPath.match(/inset\(([^)]*)\)/);
  const [clipTop = 0, , clipBottom = 0] = clip ? clip[1].split(/\s+/).map((v) => parseFloat(v) || 0) : [];
  // NOTHING ON TOP OF AN AREA (audit 2026-10-16 I-4). A borough is not a control, so responsive.mjs never
  // asks what covers it; on a landscape phone 12 of London's 33 lay under the search card, inside the box
  // and inside the clip-free SVG. Asked the way a finger asks: what is at each area's centre?
  const covered = [];
  for (const p of drawn) {
    if (p.__data__?.type !== 'Feature') continue;
    const r = p.getBoundingClientRect();
    if (!(r.width > 0)) continue;
    const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (el && !svg.contains(el)) {
      // Each boundary file names its areas under its own key (name, NAME, LAD24NM...).
      const props = p.__data__.properties || {};
      const name = Object.entries(props).find(([k, v]) => /name|nm$/i.test(k) && typeof v === 'string')?.[1] || '?';
      covered.push(`${name} under ${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''}`);
    }
  }
  return {
    boxW: box.width,
    boxH: box.height,
    visH: box.height - clipTop - clipBottom,
    geoW: x1 - x0,
    geoH: y1 - y0,
    corridors,
    covered,
    over: {
      left: Math.max(0, -x0),
      right: Math.max(0, x1 - box.width),
      top: Math.max(0, clipTop - y0),
      bottom: Math.max(0, y1 - (box.height - clipBottom)),
    },
  };
}

// What a corridor owes the viewer. `c` is one drawn flight path:
//   { type: 'arrival' | 'departure', start: [x, y], end: [x, y], len }
// in the SVG's user space, the same space as boxW x boxH. Coordinates run in
// the order flown, so the RUNWAY is `end` for an arrival and `start` for a
// departure; the other end is the outer tail, 3,000 ft out on a final or 20 km
// along track on a departure. Return null if the corridor is acceptable, or a
// short reason string if it is not.
//
// THE RULE: the RUNWAY END must be on screen; the outer tail may leave it. A
// departure really does fly off the map, but a corridor whose runway is off
// screen is a line with no visible origin - it reads as belonging to nothing.
// Strict on purpose: when phase 2 adds an airport outside a city's frame (LGW,
// LTN, STN for London), this is where that decision gets forced rather than
// slipping through. The margin is the widest stroke (2.25 px) rounded up, so a
// threshold drawn on the edge is not a failure. This is a floor, not full
// visibility: on phones the SVG is also clipped to --map-band-top/bottom.
//
// THE ONE EXCEPTION (2026-12-31): a Bay Area arrival that ends over 10 km from every airport ends at a waypoint, not a
// runway, so it is a tail like any other. By city, so no other city's far airport slips through as one.
const CORRIDOR_EDGE_PX = 3;
function corridorProblem(c, boxW, boxH, city) {
  if (city === 'bayarea' && c.type === 'arrival' && c.km > 10) return null;
  const [x, y] = c.type === 'arrival' ? c.end : c.start;
  const m = CORRIDOR_EDGE_PX;
  if (x >= -m && y >= -m && x <= boxW + m && y <= boxH + m) return null;
  return `runway end at (${Math.round(x)}, ${Math.round(y)}) is outside the ${Math.round(boxW)}x${Math.round(boxH)} box`;
}

const browser = await chromium.launch();
const failures = [];
let checks = 0;
// Corridors judged across the whole run. A rule that only ever saw zero
// corridors has checked nothing, so the run fails below if this stays 0.
let corridorsChecked = 0;
// Set on the first viewport pass, from CITY_DATA, so the floor below is the
// registry's own count rather than a literal that goes stale on city twelve.
let CITY_COUNT = 0;

for (const [w, h, label] of VIEWPORTS) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    // The page's own condition for the phone layout (PHONE_LAYOUT in index.html).
    hasTouch: w <= 900 || h <= 500,
    isMobile: w <= 900 || h <= 500,
  });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page
    .waitForFunction(() => document.querySelectorAll('#map-svg path').length > 3, { timeout: 20000 })
    .catch(() => {});
  await page.waitForTimeout(1200);

  // DRIVEN FROM CITY_DATA AND ACROSS BOTH COUNTRY TABS (2026-08-31, audit I11).
  //
  // This enumerated `.city-selector .city-btn`, and the app renders chips for
  // the ACTIVE COUNTRY only - so this gate measured 10 cities, never 11, and
  // **New York was never measured at any viewport**. Verified before the fix:
  // the distinct labels it printed were Bristol, Greater Manchester, Leicester,
  // London, Merseyside, South Yorkshire, Teesside, Tyne and Wear, West Midlands
  // and West Yorkshire, with zero mentions of New York.
  //
  // NYC is the one city with a different projection origin AND a different
  // boundary source, so it is the single city most likely to draw outside its
  // own box - and it was the one city exempt from the check written for that.
  //
  // `switchCountry` then `switchCity` rather than clicking a chip: this gate is
  // about GEOMETRY, and tests/city-switch.mjs already covers the chip as a
  // control. Both are page-scope function declarations, so they are reachable
  // from evaluate (a `let` like `currentCity` is not - it never becomes a
  // window property, which is why the switch is confirmed from the DOM below).
  const cities = await page.evaluate(() =>
    Object.entries(CITY_DATA).map(([id, d]) => ({ id, label: d.label, country: d.country }))
  );
  CITY_COUNT = cities.length;

  console.log(`\n# ${w}x${h}  ${label}`);
  for (const city of cities) {
    await page.evaluate((c) => switchCountry(c), city.country);
    await page.waitForTimeout(300);
    await toCity(page, city.id);
    await page.waitForTimeout(1300);

    // CONFIRM THE SWITCH LANDED. The old loop did
    // `.click({force:true}).catch(() => {})` and then measured whatever was on
    // screen - so a chip that had stopped switching was measured as the
    // PREVIOUS city and printed ok under the new city's name. Read it back from
    // the rendered chip, not from a variable the fix would also set.
    const active = await page.evaluate(
      () => document.querySelector('.city-selector .city-btn.active')?.textContent?.trim() ?? ''
    );
    checks++;
    if (active !== city.label) {
      failures.push(`${w}x${h} ${city.label}: switch did not land (active chip reads "${active}")`);
      console.log(`  FAIL  ${city.label.padEnd(20)} switch did not land (active "${active}")`);
      continue;
    }

    const m = await page.evaluate(measure);
    if (m.error) {
      failures.push(`${w}x${h} ${city.label}: ${m.error}`);
      console.log(`  FAIL  ${city.label.padEnd(20)} ${m.error}`);
      continue;
    }
    for (const c of m.corridors) {
      corridorsChecked++;
      const why = corridorProblem(c, m.boxW, m.boxH, city.id);
      if (why) {
        failures.push(`${w}x${h} ${city.label}: ${c.type} corridor ${why}`);
        console.log(`  FAIL  ${city.label.padEnd(20)} ${c.type} corridor ${why}`);
      }
    }
    const spill = Math.round(m.over.left + m.over.right + m.over.top + m.over.bottom);
    const fill = Math.max(m.geoW / m.boxW, m.geoH / m.visH);
    const line = `${city.label.padEnd(20)} ${Math.round(m.geoW)}x${Math.round(m.geoH)} in ${Math.round(m.boxW)}x${Math.round(m.visH)} visible  fill ${(fill * 100).toFixed(0)}%`;
    // Phone-layout sizes only (PHONE_LAYOUT: up to 900 px wide or 500 px tall, since I-5 the same day): on a
    // desktop the chrome sits beside the map, not over it.
    if ((w <= 900 || h <= 500) && m.covered.length) {
      failures.push(`${w}x${h} ${city.label}: ${m.covered.length} area(s) under page furniture: ${m.covered.slice(0, 4).join('; ')}`);
      console.log(`  FAIL  ${line}  COVERED ${m.covered.length}: ${m.covered.slice(0, 3).join('; ')}`);
      continue;
    }
    if (spill > 1) {
      const pct = (((m.over.left + m.over.right) / m.geoW) * 100).toFixed(1);
      failures.push(
        `${w}x${h} ${city.label}: ${spill}px outside the map box (${pct}% of width off-screen)`
      );
      console.log(`  FAIL  ${line}  SPILL ${spill}px`);
    } else if (fill < (w <= 480 ? MIN_FILL_UPRIGHT : MIN_FILL)) {
      failures.push(
        `${w}x${h} ${city.label}: fills only ${(fill * 100).toFixed(0)}% of the box, floor is ${(w <= 480 ? MIN_FILL_UPRIGHT : MIN_FILL) * 100}%`
      );
      console.log(`  FAIL  ${line}  TOO SMALL`);
    } else {
      console.log(`  ok    ${line}`);
    }
  }
  await ctx.close();
}
await browser.close();
server.close();

// A gate that compares nothing must fail, not pass. This repo has recorded four
// checks that reported agreement having measured none.
// The floor was `VIEWPORTS.length * 2` = 18 against a real 90 - global, so
// eight of nine viewports could contribute nothing and it still passed. It is
// now every city at every viewport, derived from the registry.
if (CITY_COUNT < 10) {
  console.error(`
FAIL: only ${CITY_COUNT} cities enumerated from CITY_DATA; expected at least 10.`);
  process.exit(1);
}
const EXPECTED_CHECKS = CITY_COUNT * VIEWPORTS.length;
if (checks < EXPECTED_CHECKS) {
  console.error(
    `\nFAIL: only ${checks} city/viewport combinations were measured; expected ${EXPECTED_CHECKS} (${CITY_COUNT} cities x ${VIEWPORTS.length} viewports).`
  );
  process.exit(1);
}

if (corridorsChecked === 0) {
  console.error('\nFAIL: no flight-path corridor was measured at any viewport; the corridor rule checked nothing.');
  process.exit(1);
}

if (failures.length) {
  console.error(`\nFAIL: ${failures.length} of ${checks} combinations draw outside the map box or too small:`);
  for (const f of failures) console.error('  - ' + f);
  process.exit(1);
}
console.log(
  `\nEvery city fits the box it is drawn in: ${checks} city/viewport combinations, ${VIEWPORTS.length} viewports including landscape.`
);
