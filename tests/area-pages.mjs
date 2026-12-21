/**
 * The generated area pages must carry REAL data and match the sitemap.
 *
 * Why this exists
 * ---------------
 * The sitemap listed eight URLs, all of them product or marketing pages, and
 * the map is client-side - so a crawler got a shell with no scores. The organic
 * surface was not weak, it was absent, and there was nothing for the embeddable
 * badge to link back to.
 *
 * These 99 pages are the fix, and the risk they introduce is worse than the
 * problem they solve if they are thin. A hundred near-identical pages carrying
 * a template and no facts is what search engines call a doorway network, and it
 * puts the whole domain's reputation behind filler. So this asserts CONTENT,
 * not existence.
 *
 * What it asserts, and why each one
 * ---------------------------------
 *   - every sitemap /area/ URL has a file      a sitemap entry with no page is
 *                                              a crawl error on every visit
 *   - every generated page is in the sitemap   the reverse; otherwise the work
 *                                              is done and undiscoverable
 *   - each page carries >= MIN facts           the doorway-page floor
 *   - no page repeats another's fact block     near-duplicate pages are the
 *                                              specific thing that gets a
 *                                              domain demoted, and a bug in the
 *                                              generator would produce exactly
 *                                              that: 99 copies of London
 *   - titles and descriptions are unique       duplicate <title> across 99 URLs
 *                                              is the same signal
 *   - no unresolved template placeholder       a stray {token} renders literally
 *
 *   node tests/area-pages.mjs
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const MIN_FACTS = 6;

const failures = [];
function check(name, pass, detail) {
  console.log(`  ${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`);
  if (!pass) failures.push(`${name}: ${detail}`);
}

console.log('\nGenerated area pages\n====================\n');

// --- collect the generated pages -------------------------------------------
const pages = [];
const areaRoot = join(ROOT, 'area');
if (!existsSync(areaRoot)) {
  console.error('FAIL: area/ does not exist. Run scripts/build_area_pages.py --write');
  process.exit(1);
}
for (const city of readdirSync(areaRoot)) {
  const cityDir = join(areaRoot, city);
  if (!statSync(cityDir).isDirectory()) continue;
  for (const borough of readdirSync(cityDir)) {
    const f = join(cityDir, borough, 'index.html');
    if (existsSync(f)) pages.push({ url: `/area/${city}/${borough}/`, file: f });
  }
}
check('pages were generated', pages.length > 50, `${pages.length} pages`);

// The cities the SITE can open, read from index.html's CITY_DATA (2026-09-30).
// bootFromQuery() ignores any other `?city=`, so a page in one of the eleven
// preview cities has no map to link to. Used by the CTA check below and by
// "every map link names a city the site can open" at the end, which also
// floors this set so an unparsed registry reds rather than exempting every page.
const indexHtml = readFileSync(join(ROOT, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const cdStart = indexHtml.indexOf('const CITY_DATA = {');
const cdEnd = cdStart === -1 ? -1 : indexHtml.indexOf('\n      };\n', cdStart);
const siteCities = new Set(
  cdEnd === -1 ? [] : [...indexHtml.slice(cdStart, cdEnd).matchAll(/^ {8}([a-z]+): \{/gm)].map((m) => m[1]),
);
const cityOf = (url) => url.split('/')[2];

// --- sitemap agreement, both directions ------------------------------------
const sitemap = readFileSync(join(ROOT, 'sitemap.xml'), 'utf8');
const listed = new Set(
  [...sitemap.matchAll(/<loc>https:\/\/underflight\.app(\/area\/[^<]*)<\/loc>/g)].map((m) => m[1]),
);
const generated = new Set(pages.map((p) => p.url));

const orphanedInSitemap = [...listed].filter((u) => u !== '/area/' && !generated.has(u));
check(
  'no sitemap URL without a page',
  orphanedInSitemap.length === 0,
  orphanedInSitemap.slice(0, 3).join(', '),
);
const missingFromSitemap = [...generated].filter((u) => !listed.has(u));
check(
  'no page missing from the sitemap',
  missingFromSitemap.length === 0,
  missingFromSitemap.slice(0, 3).join(', '),
);
check('the /area/ index is listed', listed.has('/area/'), '');

// --- content, not existence -------------------------------------------------
const titles = new Map();
const descriptions = new Map();
const factBlocks = new Map();
let thin = null;
let placeholder = null;

for (const p of pages) {
  const html = readFileSync(p.file, 'utf8');
  const facts = [...html.matchAll(/ data-fact[ >]/g)].length;
  if (facts < MIN_FACTS && !thin) thin = `${p.url} has ${facts}`;

  // A literal {token} means a .format() key was never substituted, which reads
  // to a visitor as a broken page and to a crawler as boilerplate.
  if (/\{[a-z_]+\}/.test(html) && !placeholder) placeholder = p.url;

  const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
  titles.set(title, (titles.get(title) || 0) + 1);
  const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
  descriptions.set(desc, (descriptions.get(desc) || 0) + 1);

  // The concatenated VALUES, not the labels - the labels are identical by
  // design. If two boroughs share a value block, the generator is writing one
  // borough's data under another's name, which is the WA8 join defect again.
  // The score, each score out of 10 and each finding's own words, and NOT the
  // notes: a note carries the borough's rank, so one borough's figures under
  // another's name could still differ there and pass.
  const values = [...html.matchAll(/<span class="n">([^<]*)|<dd><b>([^<]*)|<p class="find-[^"]*">([^<]*)/g)]
    .map((m) => m[1] ?? m[2] ?? m[3]).join('|');
  factBlocks.set(values, (factBlocks.get(values) || 0) + 1);
}

check('every page clears the fact floor', thin === null, thin || `min ${MIN_FACTS}`);
check('no unsubstituted template token', placeholder === null, placeholder || '');

const dupTitles = [...titles.entries()].filter(([, n]) => n > 1);
check('titles are unique', dupTitles.length === 0, dupTitles.slice(0, 2).map(([t]) => t).join(' | '));

const dupDesc = [...descriptions.entries()].filter(([, n]) => n > 1);
check('descriptions are unique', dupDesc.length === 0, `${dupDesc.length} repeated`);

const dupFacts = [...factBlocks.entries()].filter(([, n]) => n > 1);
check(
  'no two pages share a fact block',
  dupFacts.length === 0,
  dupFacts.length ? `${dupFacts.length} duplicated blocks - a borough is showing another's data` : '',
);

// --- the pages must be readable without JavaScript --------------------------
// The entire point: the map is client-side, so if these needed JS too they
// would add nothing a crawler can see.
// EVERY page, not pages[0] (2026-08-31, audit I10). These two ran on
// `pages[0]` alone - always area/bristol/bath-and-north-east-somerset - so 98
// of 99 pages were unchecked on the property the comment above calls "the
// entire point". Proven: given `<script src="https://evil.example/t.js">` and
// their score text stripped from 98 pages, all three checks passed and the file
// exited 0. The loop below already reads every file for the duplicate-block
// check, so this costs nothing.
const noScript = [];
const COUNT_TAG = '<script type="module" src="/js/count.mjs"></script>'; // the only script allowed, once
// ... beside one block of DATA (2026-11-02): the breadcrumb for search engines, build_area_pages.breadcrumb_ld().
// JSON-LD is never run and renders nothing, so readable-without-JavaScript still holds. Exactly that shape, once:
// any other ld+json type, a second breadcrumb, or a script that runs still fails.
const BREADCRUMB_LD = /<script type="application\/ld\+json">\{"@context":"https:\/\/schema\.org","@type":"BreadcrumbList"[^<]*<\/script>/;
const noScore = [];
const badCta = [];
let ctaChecked = 0;
for (const pg of pages) {
  const html = readFileSync(pg.file, 'utf8');
  // Readable WITHOUT JavaScript is the point, so the one script a page may carry is the first-party
  // analytics tag, once (2026-10-22: the area pages counted nothing, so the search entry pages were the
  // unmeasured ones). It renders nothing, the facts stay in the served HTML (checked below), and any
  // other script, or a second tag, still fails here.
  if (/<script/i.test(html.replace(COUNT_TAG, '').replace(BREADCRUMB_LD, ''))) noScript.push(pg.url);
  if (!/Underflight score out of 10/.test(html)) noScore.push(pg.url);
  // THE CALL-TO-ACTION MUST CARRY THE BOROUGH (2026-08-31, audit D1). Every
  // page links to `/?city=<key>&borough=<Name>`, and index.html read `city`
  // and never `borough` - so the one link the whole SEO surface exists to
  // provide switched to the right city and then showed the empty state. The
  // reader is fixed; this asserts the WRITER still emits what it reads.
  // The `area/index.html` listing page has no per-borough CTA, so it is
  // excluded by only testing pages that carry the score line.
  // Excluded BY URL, not by content. Gating this on the score line being
  // present meant a page that failed the score check silently vanished from
  // this one too - one assertion becoming an escape hatch from another, which
  // is the shape this file exists to catch. Found while red-proofing it.
  // A preview city has no map, so its page has no map link to deep-link
  // (2026-09-30) - excluded by URL too, and COUNTED, so the exemption cannot
  // quietly swallow every page.
  if (pg.url === '/area/' || !siteCities.has(cityOf(pg.url))) continue;
  ctaChecked += 1;
  if (!/href="\/map\/\?city=[^"]*&amp;borough=[^"]+"/.test(html)) badCta.push(pg.url);
}
check(
  'every page carries no script but the analytics tag',
  noScript.length === 0,
  noScript.length ? `${noScript.length} page(s) carry <script>: ${noScript.slice(0, 3).join(', ')}` : `${pages.length} checked`,
);
check(
  'every page has the score in served HTML',
  noScore.length === 0,
  noScore.length ? `${noScore.length} page(s) missing it: ${noScore.slice(0, 3).join(', ')}` : `${pages.length} checked`,
);
check(
  'every CTA deep-links to a borough',
  badCta.length === 0 && ctaChecked > 0,
  badCta.length ? `${badCta.length} page(s) link without &borough=: ${badCta.slice(0, 3).join(', ')}` : `${ctaChecked} on-map pages checked`,
);

// --- provenance and holder-lookup gates (2026-08-31, audits C3 and I5) ------
//
// C3: every per-fact note in build_area_pages.py is a hardcoded UK body, and
// they were printed for EVERY city - so area/nyc/brooklyn/ credited ONS, DEFRA,
// the Environment Agency, NaPTAN and HM Land Registry for its numbers, while
// the same page's derived sources paragraph said "Licence note: OGL v3.0 covers
// UK Crown copyright and does NOT apply to any data in this response". The one
// surface that renders provenance per fact was the one nothing checked.
//
// I5: the page's holder lookup was a raw `.get(borough)`, and borough-extra.json
// keys Barking and Dagenham as `Barking` - so that page silently lost Road
// noise, Air quality and Flood risk, three rows every other London page
// carries, while the data sat in the file under the other name. The alias is
// declared in four other places.
const UK_BODIES =
  /ONS Table|HM Land Registry|DEFRA|Environment Agency|NaPTAN|NHS ODS|NHS Organisation Data Service|DfE KS4/i;
const NON_UK_PREFIXES = ['/area/nyc/', '/area/bayarea/'];

const ukCredited = pages.filter(
  (p) =>
    NON_UK_PREFIXES.some((prefix) => p.url.startsWith(prefix)) &&
    UK_BODIES.test(readFileSync(p.file, 'utf8'))
);
check(
  'no non-UK page credits a UK body',
  ukCredited.length === 0,
  ukCredited.length
    ? `${ukCredited.length} page(s): ${ukCredited.map((p) => p.url).join(', ')}`
    : `${pages.filter((p) => NON_UK_PREFIXES.some((x) => p.url.startsWith(x))).length} non-UK pages checked`,
);

// The holder-lookup gate, from TWO INDEPENDENT ANGLES so it cannot be satisfied
// by the same mistake twice: count the pages missing a Road noise row, and count
// the borough-extra records that genuinely carry no roadNoise under ANY key.
// They must agree. Break the alias and the first number rises while the second
// does not.
const extra = JSON.parse(readFileSync('data/borough-extra.json', 'utf8'));
let recordsWithoutRoad = 0;
for (const [, boroughs] of Object.entries(extra)) {
  if (!boroughs || typeof boroughs !== 'object') continue;
  for (const [, rec] of Object.entries(boroughs)) {
    if (!rec || typeof rec !== 'object') continue;
    if (rec.roadNoise === undefined) recordsWithoutRoad++;
  }
}
const pagesWithoutRoad = pages.filter((p) => !/>Road noise( is |<)/.test(readFileSync(p.file, 'utf8')));
// Only cities that HAVE a borough-extra entry are comparable: NYC has no road
// data at all and is counted on both sides, Cardiff and Nottingham have no
// entry, so their pages are excluded from the page-side count. Greater Norwich
// (API-only since 2026-09-27) is the same shape.
const BACKEND_ONLY_AREAS = ['/area/cardiff/', '/area/nottingham/', '/area/norwich/'];
const comparablePagesWithoutRoad = pagesWithoutRoad.filter(
  (p) => !BACKEND_ONLY_AREAS.some((prefix) => p.url.startsWith(prefix)),
);
check(
  'every borough with road data shows it (holder lookup resolves aliases)',
  comparablePagesWithoutRoad.length === recordsWithoutRoad,
  `${comparablePagesWithoutRoad.length} page(s) without a Road noise row vs ` +
    `${recordsWithoutRoad} record(s) without roadNoise` +
    (comparablePagesWithoutRoad.length !== recordsWithoutRoad
      ? ` - mismatch: ${comparablePagesWithoutRoad.map((p) => p.url).slice(0, 4).join(', ')}`
      : ''),
);

// EVERY DATASET A PAGE CITES MUST ALSO BE CREDITED ON IT (2026-09-07, audit I7).
//
// `build_area_pages.py` capped the attribution line at `data['sources'][:6]`,
// which dropped the tail of the array - and the tail is where the environment
// datasets landed once `environment` began scoring at v3.9. Measured before the
// fix: the Environment Agency was credited on ZERO of the 90 pages that publish
// its flood band, DEFRA road Lden on none of 43, DEFRA air quality on none of
// 10. Each page printed the row - "Flood risk | Medium | Environment Agency
// RoFRS, risk after defences" - and baked it into the Environment score above.
//
// OGL v3.0 grants reuse ON CONDITION of attribution, and these are our own
// pages, in our own sitemap. Nothing checked it: this file asserted richness,
// title uniqueness and sitemap agreement, never whether a credit survived.
//
// Keyed on the licensor named in the ROW, so it tracks whatever the page
// actually publishes rather than a list maintained here.
const CITED = [
  [/Environment Agency/i, 'Environment Agency'],
  [/DEFRA/i, 'DEFRA'],
  [/NaPTAN/i, 'NaPTAN'],
  [/HM Land Registry/i, 'HM Land Registry'],
  [/NHS/i, 'NHS'],
  // The energy ratings' register (2026-12-20): its line was held back from the credits while no page showed it.
  [/MHCLG/i, 'MHCLG'],
];
const uncredited = [];
// COUNTED, because the first version of this check read `page.html`, which does
// not exist on these objects - every page fell through the `continue` and the
// check reported "99 pages" while examining NONE. Proven by reinstating the
// `[:6]` cap: it still passed. The detail string was a page COUNT, not an
// EXAMINED count, which is the exact shape this repo keeps auditing out of
// other people's gates.
let examined = 0;
for (const page of pages) {
  const html = readFileSync(page.file, 'utf8');
  // The credits block is `<p class="sources">`, built from `data['sources']`.
  // A page without one is a FAILURE, not a skip: the first version of this
  // check searched for a literal "Sources:" label that the template never
  // emits, hit `continue` on all 99 pages, and still reported them examined.
  const idx = html.indexOf('class="sources"');
  if (idx === -1) {
    uncredited.push(`${page.url}: no credits block at all`);
    continue;
  }
  examined += 1;
  const body = html.slice(0, idx);
  const credits = html.slice(idx);
  for (const [re, name] of CITED) {
    if (re.test(body) && !re.test(credits)) {
      uncredited.push(`${page.url}: cites ${name} in a fact row, credits it nowhere`);
    }
  }
}
check(
  'every dataset a page cites is credited on that page',
  uncredited.length === 0 && examined === pages.length,
  uncredited.length
    ? `${uncredited.length}: ${uncredited.slice(0, 4).join('; ')}`
    : `${examined} of ${pages.length} pages examined`,
);

// A MAP LINK MUST NAME A CITY THE MAP CAN OPEN (2026-09-30).
//
// Every page carried "Open <borough> on the Underflight map" -> /?city=<city>,
// the eleven preview pages included, and bootFromQuery() IGNORES a city that
// CITY_DATA does not hold - so Norwich's link opened LONDON's map, the exact
// complaint a Norwich user had written in about. The cities the site can open
// are read from index.html's CITY_DATA, never from the builder's
// BACKEND_ONLY_CITIES: a gate reading the writer's own list agrees with the
// writer by construction (`siteCities` is parsed near the top of this file).
// Both floors are there so a regex that stops matching (a reformatted
// registry, a reworded link) reds instead of passing on nothing.
const deadMapLinks = [];
const mapPromises = [];
let mapLinks = 0;
for (const page of pages) {
  const html = readFileSync(page.file, 'utf8');
  // Any link to the map, at /map/ (since 2026-10-06) or at the old /.
  for (const m of html.matchAll(/href="\/(?:map\/)?\?city=([^"&]+)/g)) {
    mapLinks += 1;
    if (!siteCities.has(m[1])) deadMapLinks.push(`${page.url} -> ?city=${m[1]}`);
  }
  if (!siteCities.has(cityOf(page.url)) && /See it on the map|the map shows postcode-level detail/.test(html)) {
    mapPromises.push(page.url);
  }
}
check(
  'every map link names a city the site can open',
  siteCities.size >= 10 && mapLinks > 0 && deadMapLinks.length === 0,
  deadMapLinks.length
    ? `${deadMapLinks.length}: ${deadMapLinks.slice(0, 3).join('; ')}`
    : `${mapLinks} links, ${siteCities.size} cities on the map`,
);
check(
  'a page off the map does not promise the map',
  mapPromises.length === 0,
  mapPromises.length ? `${mapPromises.length}: ${mapPromises.slice(0, 3).join('; ')}` : '',
);

console.log('');
if (failures.length) {
  console.error(`FAIL: ${failures.length} check(s) failed`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`OK: ${pages.length} area pages, real data, sitemap agrees\n`);
