// The San Francisco Bay Area on the live map: drawn, clicked, ranked and searched, with the API's scores.
//
// WHY THIS EXISTS. Release 1 (2026-10-05, Bill's ruling) put the Bay Area on
// the map with the /bay-area/ page's FACTS and no number. Its card and ranking
// are its own, so every place that prints a score is a place it could print
// "undefined/10", and every search route that assumes New York's ZIP table
// could swallow a Bay Area ZIP. Since 2026-11-07 (built for review) the card and
// the ranking carry the API's score on US scales: tests/borough-score-parity.mjs
// holds every city and persona to calc_score; this holds what a visitor SEES.
//
// WHAT IT ASSERTS, at desktop and phone widths, every off-site request aborted
// and postcodes.io answering 404 (so a name search has nowhere else to go):
//   1. The Bay Area chip draws its 50 cities, three airports and the routes.
//   2. A city opens its card ON SCREEN with the page's own facts and the API's
//      score, said to be on US scales, with no placeholder anywhere in it.
//   3. The ranking is by the API's score, best first, with * on a city whose input is withheld.
//   4. A Bay Area ZIP typed from London lands on that city's card, with the ZIP.
//   5. A Bay Area city NAME typed from London does too.
//   6. A ZIP in no drawn city says so, on screen.
//   7. A ZIP in neither table names both places Underflight covers.
//   8. A ?city=bayarea link ends with no inset, not England's arriving late.
//   9. No page errors.
//
//   node tests/bayarea-map.mjs

import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8955;
const TYPES = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.json': 'application/json',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};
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
const BASE = `http://127.0.0.1:${PORT}/`;

// The API's own scores (balanced, the page's default persona), from the score Lambda's calc_score: what the
// card and the ranking must print. Read, never typed: a score moves with every data roll.
const API_SCORES = JSON.parse(
  execFileSync(
    'python',
    [
      '-c',
      "import json, sys; sys.path.insert(0, 'backend/lambdas/score'); import app; " +
        "print(json.dumps({b: app.calc_score(b, 'bayarea', app.PERSONAS['balanced'])['score'] for b in app.CITIES['bayarea']['boroughs']}))",
    ],
    { cwd: ROOT, encoding: 'utf-8' }
  )
);

const failures = [];
let checks = 0;
const ok = (cond, label, detail = '') => {
  checks++;
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${label}${cond || !detail ? '' : `: ${detail}`}`);
  if (!cond) failures.push(label + (detail ? `: ${detail}` : ''));
};

// The panel as a sighted visitor sees it: text only from a panel with a box on
// screen, and the first paragraph hit-tested (an element that is not rendered
// still returns its text through innerText; tests/outside-coverage.mjs records
// what assuming otherwise cost).
const panel = (page) =>
  page.evaluate(() => {
    const content = document.getElementById('sidebar-content');
    const box = content.getBoundingClientRect();
    // The panel's first line: a scored city's answer card opens on its place line (.ac-where, 2026-11-26), any other card
    // on its first paragraph.
    const first = content.querySelector('.ac-where, p');
    const r = first?.getClientRects()[0];
    const top = r ? document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) : null;
    return {
      title: document.getElementById('sidebar-title').textContent.trim(),
      text: box.width && box.height ? content.innerText.replace(/\s+/g, ' ') : '',
      onScreen: !!top && (top === first || first.contains(top)),
    };
  });

// The colour actually on screen at one point, from a 1x1 screenshot. With one pixel in
// one row, every PNG filter reduces to the raw bytes, so no decoder is needed: inflate
// the image data and skip the row's filter byte.
async function pixelAt(page, x, y) {
  const png = await page.screenshot({ clip: { x: Math.round(x), y: Math.round(y), width: 1, height: 1 } });
  const idat = [];
  for (let at = 8; at < png.length; ) {
    const len = png.readUInt32BE(at);
    if (png.toString('latin1', at + 4, at + 8) === 'IDAT') idat.push(png.subarray(at + 8, at + 8 + len));
    at += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  return [raw[1], raw[2], raw[3]];
}
let desktopNoiseBlock = null;

const browser = await chromium.launch();
for (const vp of [
  { width: 1440, height: 900, label: 'desktop' },
  { width: 390, height: 844, label: 'phone' },
]) {
  const ctx = await browser.newContext({ viewport: vp, isMobile: vp.width < 900, hasTouch: vp.width < 900 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) =>
    /api\.postcodes\.io/.test(route.request().url())
      ? route.fulfill({ status: 404, contentType: 'application/json', body: '{"status":404,"error":"not found"}' })
      : route.abort()
  );
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof switchCity === 'function', { timeout: 20000 });
  const L = vp.label.padEnd(8);

  // 1. Drawn.
  await page.evaluate(() => switchCity('bayarea'));
  await page.waitForFunction(() => document.querySelectorAll('path.borough').length >= 50, null, { timeout: 20000 }).catch(() => {});
  const drawn = await page.evaluate(() => ({
    outlines: document.querySelectorAll('path.borough').length,
    airports: document.querySelectorAll('.layer-airports circle').length,
    routes: document.querySelectorAll('.layer-paths path').length,
  }));
  ok(drawn.outlines === 50 && drawn.airports === 3 && drawn.routes >= 40, `${L} the Bay Area draws 50 cities, 3 airports and its routes`, JSON.stringify(drawn));

  // 2. A city's card, on screen: the page's facts and the API's score, on US scales.
  await page.evaluate(() => selectBoroughByName('San Bruno'));
  await page.waitForTimeout(300);
  const sb = await panel(page);
  ok(
    sb.title === 'SAN BRUNO' && sb.onScreen && /94% of the city/.test(sb.text) && /SFO 10L/.test(sb.text),
    `${L} San Bruno opens its card on screen, with the page's own facts`,
    `${sb.title} / on screen ${sb.onScreen} / ${sb.text.slice(0, 140)}`
  );
  ok(
    sb.text.includes(`${API_SCORES['San Bruno']}/10`) &&
      /Not comparable with a UK score/.test(sb.text) &&
      /without warranty/.test(sb.text) &&
      /adsb\.lol \(ODbL/.test(sb.text) &&
      !/undefined|NaN|null|\[object/.test(sb.text),
    `${L} the card prints the API's score (${API_SCORES['San Bruno']}), on US scales, credited, with no placeholder`,
    sb.text.slice(0, 260)
  );

  // 2a. Arrivals (2026-10-06): drawn, and named on a card with the FAA's altitude.
  // The subject is taken from the data, not named: a city borrowed by name stops
  // testing anything the day its row changes.
  const arr = await page.evaluate(() => {
    const withAlt = (cityBoundaries.bayarea || []).find((f) => /Published altitude at/.test(f.properties.arrival || ''));
    return {
      want: BAYAREA_FLIGHT_PATHS.filter((p) => p.type === 'arrival').length,
      arrivals: BAYAREA_FLIGHT_PATHS.filter((p) => / arrival via /.test(p.name)).length,
      drawn: document.querySelectorAll('.layer-paths path[data-flight="arrival"]').length,
      name: withAlt ? withAlt.properties.name : null,
      fact: withAlt ? withAlt.properties.arrival : null,
    };
  });
  ok(arr.arrivals > 0 && arr.drawn === arr.want, `${L} every arrival line in the data is drawn`, JSON.stringify(arr));
  if (arr.name) {
    await page.evaluate((n) => selectBoroughByName(n), arr.name);
    await page.waitForTimeout(300);
    const card = await panel(page);
    ok(
      // The label is upper-cased by CSS, and innerText returns it as rendered.
      card.onScreen && /Arrival route overhead/i.test(card.text) && card.text.includes(arr.fact),
      `${L} a city under an arrival names it and the FAA's published altitude (${arr.name})`,
      card.text.slice(0, 260)
    );
  } else {
    ok(false, `${L} some city carries an arrival with a published altitude`, 'none in us-bayarea-cities.json');
  }

  // 3. The ranking: by the API's score, best first (Bill, 2026-11-07), * explained beside the table.
  const rank = await page.evaluate(() => {
    renderBoroughRanking();
    const head = [...document.querySelectorAll('#borough-ranking thead th')].map((t) => t.textContent.trim());
    const rows = [...document.querySelectorAll('#borough-ranking tbody tr')];
    const first = rows.map((tr) => tr.dataset.rankName);
    // The cell renders `<span aria-hidden>GLYPH</span> 7.9`, a withheld input adding a `*`: the number in it.
    const scores = Object.fromEntries(
      rows.map((tr) => [tr.dataset.rankName, parseFloat((tr.querySelector('td.col-score')?.textContent.match(/[\d.]+/) || [])[0])])
    );
    return { head, first, n: first.length, scores, text: document.getElementById('borough-ranking').innerText };
  });
  const wrongScores = Object.entries(API_SCORES).filter(([name, want]) => rank.scores[name] !== want);
  ok(
    rank.n === Object.keys(API_SCORES).length &&
      rank.head.includes('On the noise map') &&
      rank.head.some((h) => /^Score/.test(h)) &&
      wrongScores.length === 0 &&
      /profile's score/.test(rank.text) &&
      /Not comparable with a UK score/.test(rank.text),
    `${L} the ranking lists the ${Object.keys(API_SCORES).length} cities, each with the API's score`,
    JSON.stringify({ head: rank.head, n: rank.n, wrong: wrongScores.slice(0, 3) })
  );
  // The order is the API's scores, best first, ties by name: derived from API_SCORES, never a named city.
  const wantOrder = Object.entries(API_SCORES).sort((a, b) => b[1] - a[1] || (a[0] > b[0] ? 1 : -1)).map(([n]) => n);
  ok(
    rank.first.join('|') === wantOrder.join('|') && /\* An input is withheld, not estimated/.test(rank.text),
    `${L} the ranking is by the API's score, best first (${wantOrder[0]}), and says what * means`,
    `${rank.first.slice(0, 3).join(', ')} vs ${wantOrder.slice(0, 3).join(', ')}`
  );

  // 4. A Bay Area ZIP from London.
  await page.evaluate(() => switchCity('london'));
  await page.waitForFunction(() => document.querySelectorAll('path.borough').length === 33, null, { timeout: 20000 });
  await page.evaluate(() => triggerSearch('94301'));
  await page.waitForFunction(() => /PALO ALTO/i.test(document.getElementById('sidebar-title').textContent), null, { timeout: 20000 }).catch(() => {});
  const zip = await panel(page);
  ok(
    /PALO ALTO/i.test(zip.title) && zip.onScreen && /ZIP 94301[\s\S]*In Palo Alto\./i.test(zip.text) &&
      /ZIP 94301 is scored as Palo Alto/.test(zip.text) && zip.text.includes(`${API_SCORES['Palo Alto']}/10`),
    `${L} ZIP 94301 typed on London's map opens Palo Alto with its ZIP line, scored as the city`,
    `${zip.title} / ${zip.text.slice(0, 160)}`
  );
  // 4z. The answer first (Bill's pick A, 2026-11-26): the card opens on the headline and pills the front page and the area
  // page say, read here from the FRONT PAGE'S file (the other holder of build_bayarea_records.answer()), each compared share
  // drawn beside California's, and a pill opens the tile it names.
  {
    const front = JSON.parse(await readFile(join(ROOT, 'data', 'us-bayarea-front.json'), 'utf8'));
    const want = front.rows.find((r) => r.borough === 'Palo Alto').answer;
    const card = await page.evaluate(() => ({
      head: document.querySelector('#sidebar-content .answer-card .ac-head')?.textContent.trim(),
      pills: [...document.querySelectorAll('#sidebar-content .ac-pill')].map((b) => b.dataset.pillKey),
      bars: document.querySelectorAll('#sidebar-content details.tile .t-bars').length,
    }));
    ok(
      Boolean(want.lead) && card.head === want.lead && JSON.stringify(card.pills) === JSON.stringify(want.pills.map((x) => `${x.key}|${x.pill}`)) && card.bars === want.compare.length,
      `${L} Palo Alto's card opens on the answer's headline and pills, each compared share beside California's`,
      JSON.stringify({ card, lead: want.lead })
    );
    const first = want.pills[0];
    await page.locator(`#sidebar-content .ac-pill[data-pill-key="${first.key}|${first.pill}"]`).click();
    const opened = await page.evaluate((k) => document.querySelector(`#sidebar-content details.tile[data-finding="${k}"]`)?.open === true, first.key);
    ok(opened, `${L} the "${first.pill}" pill opens its tile`, `tile ${first.key} open: ${opened}`);
  }

  // 4a. The ZIP tier: its own AREA's facts and outline, then its city's (layer 1, 2026-10-05).
  await page.evaluate(() => switchCity('london'));
  await page.waitForFunction(() => document.querySelectorAll('path.borough').length === 33, null, { timeout: 20000 });
  await page.evaluate(() => triggerSearch('94066'));
  await page.waitForFunction(() => /ZIP 94066/i.test(document.getElementById('sidebar-title').textContent), null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(300);
  const zipTier = await panel(page);
  const zipOutline = await page.evaluate(() => document.querySelectorAll('.tier-outline').length);
  ok(
    zipTier.onScreen && /89% of the ZIP area, from San Francisco International/.test(zipTier.text) && /94% of the city/.test(zipTier.text) && zipOutline === 1,
    `${L} ZIP 94066 shows its own area's facts and outline, then San Bruno's`,
    `outline ${zipOutline} / ${zipTier.text.slice(0, 220)}`
  );

  // 4b. The neighbourhood tier: a name typed on London's map.
  await page.evaluate(() => switchCity('london'));
  await page.waitForFunction(() => document.querySelectorAll('path.borough').length === 33, null, { timeout: 20000 });
  await page.evaluate(() => triggerSearch('Excelsior'));
  await page.waitForFunction(() => /EXCELSIOR/i.test(document.getElementById('sidebar-title').textContent), null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(300);
  const nh = await panel(page);
  const nhOutline = await page.evaluate(() => document.querySelectorAll('.tier-outline').length);
  ok(
    /EXCELSIOR/i.test(nh.title) && nh.onScreen && /A neighbourhood of San Francisco/.test(nh.text) && /60% of the neighbourhood/.test(nh.text) && nhOutline === 1 &&
      /Not scored/.test(nh.text) && !/\/10/.test(nh.text),
    `${L} "Excelsior" opens a San Francisco neighbourhood card with its own facts and outline, and no score of its own`,
    `${nh.title} / outline ${nhOutline} / ${nh.text.slice(0, 160)}`
  );

  // 4c. San Francisco's card names its neighbourhoods; the ranking toggles to them.
  await page.evaluate(() => selectBoroughByName('San Francisco'));
  await page.waitForFunction(() => document.querySelectorAll('#sidebar-content [data-nhood]').length > 0, null, { timeout: 15000 }).catch(() => {});
  const listed = await page.evaluate(() => ({
    n: document.querySelectorAll('#sidebar-content [data-nhood]').length,
    outline: document.querySelectorAll('.tier-outline').length,
  }));
  ok(listed.n === 41 && listed.outline === 0, `${L} San Francisco's card lists its 41 neighbourhoods, and drops the last outline`, JSON.stringify(listed));
  const nhRank = await page.evaluate(async () => {
    renderBoroughRanking();
    document.getElementById('bay-ranking-toggle').click();
    for (let i = 0; i < 50 && !document.querySelector('#borough-ranking tr[data-rank-action="neighbourhood"]'); i++) await new Promise((r) => setTimeout(r, 100));
    const rows = [...document.querySelectorAll('#borough-ranking tbody tr')].map((tr) => tr.dataset.rankName);
    document.getElementById('bay-ranking-toggle').click(); // back to the cities, as the next checks expect
    return { n: rows.length, first: rows[0] };
  });
  ok(nhRank.n === 41 && nhRank.first === 'Visitacion Valley', `${L} the ranking toggles to San Francisco's 41 neighbourhoods, noise-map order`, JSON.stringify(nhRank));

  // 4d. Suggestions as you type, which the UK lookup could not give: on the Bay
  // Area's map a neighbourhood, and its cities labelled as cities.
  const suggest = async (text) => {
    await page.fill('#search-input', '');
    await page.fill('#search-input', text);
    await page.waitForFunction(() => document.querySelectorAll('#autocomplete-dropdown .autocomplete-item').length > 0, null, { timeout: 8000 }).catch(() => {});
    return page.evaluate(() => [...document.querySelectorAll('#autocomplete-dropdown .autocomplete-item')].map((i) => `${i.dataset.type}:${i.dataset.value}:${i.querySelector('.ac-area')?.textContent || ''}`));
  };
  const nhSuggest = await suggest('Exce');
  ok(nhSuggest.includes('nhood:Excelsior:San Francisco neighbourhood'), `${L} typing "Exce" on the Bay Area suggests the Excelsior neighbourhood`, nhSuggest.join(' | '));
  const citySuggest = await suggest('San B');
  ok(citySuggest.includes('borough:San Bruno:City'), `${L} the Bay Area's cities are suggested as cities, not boroughs`, citySuggest.join(' | '));

  // 4e. A ZIP suggested from London's map, chosen with a click.
  await page.evaluate(() => switchCity('london'));
  await page.waitForFunction(() => document.querySelectorAll('path.borough').length === 33, null, { timeout: 20000 });
  const zipSuggest = await suggest('9406');
  ok(zipSuggest.includes('zip:94066:ZIP · San Bruno'), `${L} typing "9406" on London's map suggests ZIP 94066`, zipSuggest.join(' | '));
  await page.locator('#autocomplete-dropdown .autocomplete-item[data-value="94066"]').click();
  await page.waitForFunction(() => /ZIP 94066/i.test(document.getElementById('sidebar-title').textContent), null, { timeout: 20000 }).catch(() => {});
  ok(/ZIP 94066/i.test((await panel(page)).title), `${L} choosing the suggested ZIP opens it`, (await panel(page)).title);
  await page.evaluate(() => triggerSearch('94128'));
  await page.waitForFunction(() => /ZIP 94128/i.test(document.getElementById('sidebar-title').textContent), null, { timeout: 20000 }).catch(() => {});
  ok(/inside the ZIP area/.test((await panel(page)).text), `${L} a ZIP holding an airport says it is inside the ZIP area, not "the city"`, (await panel(page)).text.slice(0, 260));

  // 5. A Bay Area city name from London (postcodes.io answers 404, so only the Bay Area can find it).
  await page.evaluate(() => switchCity('london'));
  await page.waitForFunction(() => document.querySelectorAll('path.borough').length === 33, null, { timeout: 20000 });
  await page.evaluate(() => triggerSearch('Livermore'));
  await page.waitForFunction(() => /LIVERMORE/i.test(document.getElementById('sidebar-title').textContent), null, { timeout: 20000 }).catch(() => {});
  const named = await panel(page);
  ok(/LIVERMORE/i.test(named.title) && named.onScreen && /36% of the city, from Livermore Municipal/.test(named.text), `${L} "Livermore" typed on London's map opens Livermore's facts`, `${named.title} / ${named.text.slice(0, 160)}`);

  // 6. A ZIP in no drawn city.
  await page.evaluate(() => triggerSearch('94305'));
  await page.waitForFunction(() => /ZIP 94305/i.test(document.getElementById('sidebar-title').textContent), null, { timeout: 20000 }).catch(() => {});
  const cdp = await panel(page);
  ok(
    /ZIP 94305/i.test(cdp.title) && cdp.onScreen && /Santa Clara County/.test(cdp.text) && /Stanford/.test(cdp.text) && !/\/10/.test(cdp.text),
    `${L} a ZIP in no drawn city says so, on screen, names where it is, and borrows no city's score`,
    `${cdp.title} / ${cdp.text.slice(0, 160)}`
  );

  // 7. A ZIP in neither table.
  await page.evaluate(() => triggerSearch('90210'));
  await page.waitForFunction(() => document.getElementById('sidebar-title').textContent.trim() === 'NOT FOUND', null, { timeout: 20000 }).catch(() => {});
  const none = await panel(page);
  ok(none.title === 'NOT FOUND' && none.onScreen && /New York City/.test(none.text) && /Bay Area/.test(none.text), `${L} a ZIP in neither table names both places covered`, none.text.slice(0, 160));

  // 8. A ?city=bayarea link must not end with England's inset on screen. London's
  // silhouette is fetched at boot and held back here, so it lands AFTER the
  // switch, which is how the live page came to show it (2026-10-05).
  await page.route('**/data/uk-locator.json', async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  await page.goto(`${BASE}?city=bayarea`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelectorAll('path.borough').length >= 50, null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const inset = await page.evaluate(() => {
    const box = document.getElementById('locator');
    const shown = !!box && !box.hidden && getComputedStyle(box).display !== 'none';
    return { shown, region: document.querySelector('.locator-region')?.textContent || '', bay: !!document.querySelector('#locator-cities [data-city="bayarea"]') };
  });
  // The inset is hidden at 900px and below by design (no room beside the map). Above
  // that it must show, and be the US's with the Bay Area marked - never England's
  // arriving after the switch, and never absent, which is how it shipped on 5 Oct.
  const insetWanted = vp.width > 900;
  ok(insetWanted ? inset.shown && inset.region === 'Contiguous United States' && inset.bay : !inset.shown, `${L} a ?city=bayarea link shows ${insetWanted ? 'the US inset with the Bay Area marked' : 'no inset, as at every phone width'}`, JSON.stringify(inset));
  // No UK prompt on a Bay Area page (the first-run banner's "Type a postcode (e.g. SW11 1AA)" was the old form of this;
  // the banner went on 2026-11-11). The Try chips are the Bay Area's own, the phone's row and the empty panel alike.
  await page.waitForFunction(() => [...document.querySelectorAll('#search-try .quicksearch-chip')].some((b) => b.textContent === 'Palo Alto'), null, { timeout: 15000 }).catch(() => {});
  const { chips, own } = await page.evaluate(() => ({
    chips: [...document.querySelectorAll('#search-try .quicksearch-chip, #sidebar-content .quicksearch-chip')].map((b) => b.textContent),
    own: CITY_DATA.bayarea.tryExamples,
  }));
  ok(chips.length > 0 && chips.every((c) => own.includes(c)) && !chips.includes('SW11 1AA'), `${L} a ?city=bayarea link offers the Bay Area's own Try chips, never London's`, JSON.stringify(chips));

  // The noise scale's blocks are translucent, as the map paints them. On the phone's
  // dark legend they composited darker than anything on the map (audit 2026-10-05
  // M-19), so the same block must show the same colour on a phone as on a desktop.
  // Measured in rendered pixels, not in the style the fix sets. On London's map: its
  // DEFRA picture is self-hosted and paints offline, where BTS's tiles (aborted here)
  // leave the Bay Area's scale correctly hidden. This loop is the live map's
  // desktop-and-phone pair, which is why the check lives in it.
  {
    await page.goto(`${BASE}?city=london`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => { const g = document.getElementById('legend-noise-scale'); return g && getComputedStyle(g).display !== 'none'; }, null, { timeout: 20000 }).catch(() => {});
    await page.evaluate(() => { const t = document.getElementById('legend-toggle'); if (t && t.getAttribute('aria-expanded') === 'false') t.click(); });
    const block = page.locator('#noise-scale-bar > span').nth(2);
    await block.scrollIntoViewIfNeeded().catch(() => {});
    const box = await block.boundingBox();
    const rgb = box ? await pixelAt(page, box.x + box.width / 2, box.y + box.height / 2) : null;
    if (vp.width > 900) {
      desktopNoiseBlock = rgb;
      ok(Boolean(rgb), `${L} the noise scale is drawn`, '');
    } else {
      const gap = rgb && desktopNoiseBlock ? Math.max(...rgb.map((v, i) => Math.abs(v - desktopNoiseBlock[i]))) : 255;
      ok(gap <= 4, `${L} a noise-scale block shows the colour it shows on a desktop (audit M-19)`, `phone ${rgb} vs desktop ${desktopNoiseBlock}`);
    }
  }

  ok(errors.length === 0, `${L} no page errors`, errors.join(' | '));
  await ctx.close();
}
// 10. A search fired the instant the page's script runs, before the map is built:
// it reached switchCity() with no projection and threw "reading 'center'" (seen
// live, 2026-10-05). It must wait for the map and land.
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
  // init() awaits London's outlines before it builds the projection; held back,
  // the window a slow connection opens is reproduced on a fast one.
  await page.route('**/data/london-boroughs.json', async (route) => {
    await new Promise((r) => setTimeout(r, 2000));
    await route.continue();
  });
  await page.goto(BASE, { waitUntil: 'commit' });
  await page.waitForFunction(() => typeof triggerSearch === 'function', null, { timeout: 20000, polling: 5 });
  await page.evaluate(() => { triggerSearch('94066').catch((e) => { window.__early = String(e); }); });
  await page.waitForFunction(() => /ZIP 94066/i.test(document.getElementById('sidebar-title')?.textContent || '') || window.__early, null, { timeout: 25000 }).catch(() => {});
  const early = await page.evaluate(() => ({ title: document.getElementById('sidebar-title').textContent.trim(), err: window.__early || '' }));
  ok(/ZIP 94066/i.test(early.title) && !early.err && errors.length === 0, 'a ZIP searched before the map is built waits for it and lands', `${early.title} / ${early.err} / ${errors.join(' | ')}`);
  await page.close();
}

// /bay-area/ on a phone (audit 2026-10-05 M-19): its map is drawn 900 units wide, so
// at 390px every label rendered at 40% - city names 3-4px tall. Measured on the
// rendered text, not on the stylesheet: every label still SHOWING must be legible.
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  const page = await ctx.newPage();
  await page.goto(`${BASE}bay-area/`, { waitUntil: 'domcontentloaded' });
  const labels = await page.$$eval('svg.map text', (ts) =>
    ts.filter((t) => getComputedStyle(t).display !== 'none' && t.getBoundingClientRect().height > 0).map((t) => ({ text: t.textContent, h: t.getBoundingClientRect().height })),
  );
  const small = labels.filter((l) => l.h < 9);
  ok(labels.length >= 3 && small.length === 0, `/bay-area/ at 390px: every map label showing is legible (${labels.length} showing)`, small.slice(0, 4).map((l) => `${l.text} ${l.h.toFixed(1)}px`).join(', '));
  await ctx.close();
}

await browser.close();
server.close();

const EXPECTED = 2 * 21 + 1;
if (checks < EXPECTED) {
  console.error(`\nFAIL: ran ${checks} checks, expected ${EXPECTED}.`);
  process.exit(1);
}
if (failures.length) {
  console.error(`\nFAIL: ${failures.length} problem(s):`);
  for (const f of failures) console.error('  - ' + f);
  process.exit(1);
}
console.log(`\nThe Bay Area is drawn, searched and ranked, with the API's scores: ${checks} checks.`);
