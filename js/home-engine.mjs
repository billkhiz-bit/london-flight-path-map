/* global d3 */
/* The engine behind the front page (home/index.html, served at /) and its mockups
   (design/homepage-v*.html): the live map, the city chips, the working
   postcode-or-place search, the council-area card, the layer toggles and the
   zoom. Each layout is markup round the same ids (#map, #chips, #check, #pc,
   #status, #answer and its parts, #borough and its parts, #ramp, the toggles
   and zoom buttons); any of them may be absent from a mockup, so every lookup
   tolerates a missing element. One copy, here.

   What it reads, all served by this site: the borough outlines, borough-extra,
   flight-procedures and the noise pictures the live map uses, plus the open
   data CSV (/open-data/) for every council area's Underflight score - so a borough
   tap shows a real score without an API key and without spending anyone's
   quota. A postcode goes to postcodes.io and then the key-free
   /v1/environment. The runway geometry is js/flight_geometry.mjs, the one
   holder the two report generators use. */
import { AIRPORT_NAME, closest, compass, finalOverhead, plane, reciprocal, roundFt, routesNear, towards, unglidedOverhead } from '/js/flight_geometry.mjs';
import { districtOf, planesLinks, planesModel, planesNearest, planesNodes, planesNotes, planesWalk } from '/js/planes.mjs';
import { bindHours, hoursDue, hoursHtml, hoursModel, loadHours } from '/js/planes-hours.mjs';
import { EXAMPLE, bindPlaceBox, noPointSaid, postcodeCompletions } from '/js/place-box.mjs';
import { airFigure, airPanel, answerLead, exampleFigures, layerSteps } from '/js/home-sections.mjs';
import { readWords } from '/js/find-words.mjs';
import { wireNews } from '/js/news-signup.mjs';
import {
  DEFRA_LDEN_SCALE,
  LONDON_RASTER,
  airNoteList,
  correctionHref,
  haveYourSay,
  monitorFact,
  monitorSetting,
  nearestMonitor,
  nearestSensor,
  nearestStation,
  sensorFact,
  sensorSetting,
  stationDistance,
} from '/js/street_report.mjs';

// The full map's address since the front page took / (2026-10-06). Every link
// from here to the map goes through it.
const MAP_PATH = '/map/';

// ---- what the page knows: the same data files the live site ships ----
// DEFRA's colours and London's picture box come from js/street_report.mjs, whose
// copies are held to index.html's on every report run and in preflight; this
// engine kept a third copy of each until 2026-10-06.
const DEFRA = DEFRA_LDEN_SCALE.map((b) => b.colour);
// BTS's seven colours, as NOISE_SCALE_BTS in index.html: the Bay Area's picture.
const BTS = ['#FFC107', '#FF8000', '#FF0000', '#FF3399', '#A300CC', '#5200CC', '#0000FF'];
const CITIES = [
  ['london', 'London'], ['manchester', 'Greater Manchester'], ['westmidlands', 'West Midlands'],
  ['westyorkshire', 'West Yorkshire'], ['southyorkshire', 'South Yorkshire'], ['merseyside', 'Merseyside'],
  ['tyneandwear', 'Tyne and Wear'], ['bristol', 'Bristol'], ['leicester', 'Leicester'], ['teesside', 'Teesside'],
  ['bayarea', 'San Francisco Bay Area'], ['nyc', 'New York'],
];
const CITY_NAME = Object.fromEntries(CITIES);
// Own keys only: `CITY_NAME.constructor` is truthy, so ?city=constructor
// once opened a map that could not load (audit 2026-10-05 M-6).
const isMapCity = (k) => Object.hasOwn(CITY_NAME, k);

// ---- engagement: the first thing a visitor DOES (ROADMAP 3b, 2026-10-07) ----
// GoatCounter has no bounce rate, and "more interactive, fewer bounces" (Bill, 6 Oct) cannot be
// judged without one. So the front page counts `front-engaged` ONCE per page view, at the first
// action a visitor takes, and each way in once (`front-search`, `front-example`, `front-city`,
// `front-map`, and since 2026-11-04 `front-place-pick`, `front-fold-<which>`, `front-full-map`, and since 2026-12-10
// `front-apart-play` and `front-apart-<layer>`, and since 2026-12-22 `front-film-<which>`: each the NAME of a control, never a postcode or anything typed): engaged views over views of / is the measure. Only a person's
// actions count; a deep link runs search() at boot and is never engagement, so the calls sit
// on the controls, not in search(). Like every page count, no cookie and no identifier
// (privacy s2c). A way is recorded only once GoatCounter has taken it, and analytics must
// never break the page (the full map's trackEvent lesson, 2026-08-24).
const engagedWays = new Set();
// Whether the visitor has done anything yet, counted or not (an ad blocker stops the count, never this):
// the example answer gives way to it (search()).
let acted = false;
// `acts: false` counts a way in without standing the example down: news by email is below the hero and has nothing to
// do with the answer, so a sign-up before the example lands must not leave the answer empty (code review 2026-11-22).
export function engaged(way, { acts = true } = {}) {
  if (acts) acted = true;
  if (engagedWays.has(way)) return;
  try {
    const gc = window.goatcounter;
    if (!gc || typeof gc.count !== 'function') return;
    if (engagedWays.size === 0) gc.count({ path: 'event/front-engaged', title: 'front-engaged', event: true });
    gc.count({ path: `event/front-${way}`, title: `front-${way}`, event: true });
    engagedWays.add(way);
  } catch {
    /* never break the page for analytics */
  }
}

// ---- "count my vote": where a visitor the map does not cover wants it next (Bill, 2026-10-13) ----
// A count, not a form: each vote is a GoatCounter event, so nothing is stored here and no one is
// identified. It carries the COUNCIL AREA postcodes.io returned, never the postcode (the 11 Oct
// audit I-1 fix keeps postcodes out of analytics), or a country from a FIXED list, never free text,
// which would let people type addresses into analytics. "Email me when it is covered" waits for
// verified signup (audit I17) and the ICO fee. The counts are measured demand for EXPANSION.md.
// The list is a judgement: shape it from GoatCounter's Locations, keeping 'other' last.
export const WANT_COUNTRIES = [
  ['gb', 'Elsewhere in the UK'], ['ie', 'Ireland'], ['us', 'United States (another city)'], ['ca', 'Canada'],
  ['au', 'Australia'], ['nz', 'New Zealand'], ['fr', 'France'], ['de', 'Germany'], ['nl', 'Netherlands'],
  ['es', 'Spain'], ['it', 'Italy'], ['ae', 'United Arab Emirates'], ['qa', 'Qatar'], ['sa', 'Saudi Arabia'],
  ['in', 'India'], ['pk', 'Pakistan'], ['sg', 'Singapore'], ['other', 'Somewhere else'],
];
const WANT_THANKS = 'Thank you';
export const wantSlug = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const wantSent = new Set();
function sendWant(kind, key, label) {
  const path = `event/want/${kind}/${wantSlug(key)}`;
  if (wantSent.has(path)) return; // once per place per page view
  wantSent.add(path);
  try {
    const gc = window.goatcounter;
    if (gc && typeof gc.count === 'function') gc.count({ path, title: `Want covered: ${label}`, event: true });
  } catch {
    /* never break the page for analytics */
  }
}
// The button keeps focus when it is done (a removed button drops a keyboard user at the top of
// the page), and says "Thank you", never "counted": the counter skips silently on an opted-out
// browser, so the page cannot know a vote went anywhere.
function voted(button) {
  button.textContent = WANT_THANKS;
  button.setAttribute('aria-disabled', 'true');
}
function hideWant() {
  for (const id of ['ans-want', 'want-country']) {
    const el = byId(id);
    if (el) { el.hidden = true; el.textContent = ''; }
  }
}
// Under the answer for a UK postcode no city covers.
function wantArea(district) {
  const el = byId('ans-want');
  if (!el || !district) return;
  el.innerHTML = `Want <b>${esc(district)}</b> on the map? <button type="button" class="linkish">Count my vote</button>`;
  el.hidden = false;
  const button = el.querySelector('button');
  button.addEventListener('click', () => {
    if (button.getAttribute('aria-disabled') === 'true') return;
    sendWant('uk', district, district);
    voted(button);
  });
}
// Under the status line, when a search finds nothing we cover: a name we do not know, or a ZIP
// outside the Bay Area table. `preset` picks a likely country (a US ZIP: 'us').
function wantCountry(preset = '') {
  const el = byId('want-country');
  if (!el) return;
  const options = WANT_COUNTRIES.map(([c, n]) => `<option value="${c}"${c === preset ? ' selected' : ''}>${esc(n)}</option>`).join('');
  el.innerHTML = '<label for="want-country-select">Somewhere we do not cover yet? Tell us where you would like us to cover next:</label>'
    + `<span class="want-row"><select id="want-country-select"><option value="">Choose a country</option>${options}</select>`
    + '<button type="button" class="want-go">Count my vote</button></span>';
  el.hidden = false;
  const select = el.querySelector('select');
  const button = el.querySelector('button');
  // A new choice is a new vote: the button comes back for it.
  select.addEventListener('change', () => { button.textContent = 'Count my vote'; button.removeAttribute('aria-disabled'); });
  button.addEventListener('click', () => {
    const code = select.value;
    if (!code || button.getAttribute('aria-disabled') === 'true') return;
    sendWant('country', code, WANT_COUNTRIES.find(([c]) => c === code)?.[1] || code);
    voted(button);
  });
}

const hero = document.querySelector('.hero');
// The Bay Area here is drawn from the files the /bay-area/ page is built from:
// its outlines the Census places, its noise picture the one that page serves,
// and its LINES from data/us-bayarea-routes.json (2026-10-07), the same records
// scripts/build_bayarea_map_data.py writes into the live map: finals, departures
// cut at the page's 30 km, and the coded arrivals. They used to be re-derived
// here from the raw FAA record, with whole departures and no arrivals at all.
const US = {
  // `front`: each city's score from the score engine, its inputs in words with their sources and years, and the
  // US-scales line (scripts/build_bayarea_front.py, 2026-11-07). Optional: without it a card says so, never "not scored".
  bayarea: { places: '/data/us-bayarea-places.json', proc: '/data/us-flight-procedures.json', routes: '/data/us-bayarea-routes.json', noiseDir: '/bay-area/', front: '/data/us-bayarea-front.json' },
  // New York (Bill, 2026-10-06: "show on the main screen instead of going to the full map"):
  // the map's own outlines, the FAA's routes for JFK, LaGuardia, Newark and Teterboro, and
  // scripts/build_nyc_front.py's file - the US noise picture's frame and one row per borough
  // from the score engine, in the open-data CSV's row shape.
  // Its lines from data/us-nyc-routes.json since 2026-10-07: the Bay Area's derivation, run for
  // JFK, LaGuardia, Newark and Teterboro (scripts/build_nyc_front.py), arrivals included.
  nyc: { data: '/data/us-nyc.json', outlines: '/data/nyc-boroughs.json', proc: '/data/us-flight-procedures.json', routes: '/data/us-nyc-routes.json' },
};
const isUs = (key) => Object.hasOwn(US, key);
// London's picture is the one file not described by aircraft-noise-rasters.json.
const LONDON_PNG = { png: `/${LONDON_RASTER.png}`, bbox: LONDON_RASTER.bbox };
// js/api-base.js is the one holder of the API host; the literal is for a mockup opened without it.
const API_ROOT = window.API_BASE || 'https://2gjfdzg20c.execute-api.eu-west-2.amazonaws.com/prod';
const ENV = `${API_ROOT}/v1/environment`;
const CSV = '/open-data/underflight-boroughs.csv';
// How many routes on this map cross each council area, per UK region the map draws: written by
// scripts/build_area_route_crossings.mjs from routesAcross() below, so the Find list can say so for every
// region at once without a second copy of the geometry (audit 2026-10-16 I-3).
const CROSSINGS = '/data/area-route-crossings.json';
const FT_KM = 0.0003048;
// When the panel stacks above the map rather than floating over it: the SAME
// query as the @media rule in home/index.html (audit 2026-10-05 I-4). The
// engine used to decide on the map's own width (> 760px) while the CSS tested
// the viewport, so 761-826px got the floating CSS with a full-width map beneath.
const STACKED = '(max-width: 1279px), (max-height: 500px)';
// How far out an airport counts as "near" a searched postcode, and how close to
// an approach line a street must be to be called "under" it. The street report
// (scripts/address_noise_report.mjs) uses its own, wider ones (40 km and 5 km):
// it is read for one address, this is glanced at for a postcode.
const AIRPORT_SCOPE_KM = 30;
const ZOOM_MAX = 6;
const ZOOM_STEP = 1.6;

// ---- trial (2026-10-03): an Ordnance Survey street background ----
// The OS Maps API's OpenData layers cost nothing at any zoom this map reaches
// (ROADMAP "OS open maps API"), but need a Data Hub key. No key is in the
// source: opening /#oskey=<key> once stores it on that device and
// takes it out of the address bar; #oskey=off forgets it. The FRAGMENT, not the
// query (audit 2026-10-05 M-1): a query string reaches the server and the service
// worker's page cache, which kept the key after #oskey=off; a fragment reaches
// neither. A ?oskey= in the query is dropped unread. Without a key the
// Streets button stays hidden and nothing is asked of api.os.uk.
const OS_LAYER = 'Light_3857'; // the muted style, so the noise picture reads over it; Road_3857 and Outdoor_3857 also exist
const OS_ZOOM = [7, 16]; // the OpenData band; Premium starts at 17
const OS_MAX_TILES = 80;
const OS_KEY_STORE = 'osMapsKey';
const osKey = {
  get() { try { return localStorage.getItem(OS_KEY_STORE) || ''; } catch { return ''; } },
  set(v) { try { if (v) localStorage.setItem(OS_KEY_STORE, v); else localStorage.removeItem(OS_KEY_STORE); } catch { /* storage blocked: the trial stays off */ } },
};

const byId = (id) => document.getElementById(id);
const svg = d3.select('#map');
const tip = byId('tip');
const state = {
  city: null, boroughs: null, extra: null, proc: null, rasters: null, projection: null,
  usProc: null, usNoise: null, usPlaces: null,
  nycDoc: null, nycNoise: null, // scripts/build_nyc_front.py's file, and its picture placed on the map
  usZips: null, // the Census ZIP areas of the four Bay Area counties, fetched on the first ZIP typed
  rows: [], // the open-data CSV, one object per council area
  crossings: null, // { city: Map(normalised area name -> routes crossing it) }, from CROSSINGS
  layers: { noise: true, lines: true, streets: false, fit: true },
  zoom: null, k: 1,
  routes: [], // every drawn route as view-space segments with its tooltip, for the pointer-distance check
  selected: null, // the name of the council area or Bay Area place whose card is open
};


const ramp = byId('ramp');
// The ramp is the palette of the picture on the map: DEFRA's in England, BTS's
// in the Bay Area. It was DEFRA's everywhere, so not one colour painted over
// the Bay Area appeared in its legend (audit 2026-10-05 M-11).
const paintRamp = (key) => {
  if (ramp) ramp.innerHTML = (isUs(key) ? BTS : DEFRA).map((c) => `<b style="background:${c}"></b>`).join('');
};
paintRamp('london');

const dest = (lat, lon, brg, km) => {
  const R = 6371.0088, d = km / R, b = (brg * Math.PI) / 180, la = (lat * Math.PI) / 180, lo = (lon * Math.PI) / 180;
  const la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(b));
  const lo2 = lo + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(la2));
  return [(lo2 * 180) / Math.PI, (la2 * 180) / Math.PI];
};
const size = () => { const r = svg.node().getBoundingClientRect(); return [Math.max(320, r.width), Math.max(300, r.height)]; };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Same normalisation as the live map's borough matcher: postcodes.io writes
// "Bristol, City of" and "St. Helens" where the registry has "City of Bristol"
// and "St Helens".
const norm = (s) => String(s).toLowerCase().replace(/[.,]/g, '').replace(/\s+/g, ' ').trim().replace(/^(.*) city of$/, 'city of $1');
// build_area_pages.py's slug(): lowercase, runs of anything else become one hyphen.
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const fmt1 = (v) => (v === '' || v == null ? null : Number(v).toFixed(1));
// One decimal at every distance, as the full map's panel and the street report
// print it: whole km above 10 had TW9 3PZ at "10 km" here and "10.2 km" there.
const km = (d) => d.toFixed(1) + ' km';
const ugm3 = (v) => (v === '' || v == null ? '' : ` (${v} µg/m³)`);

// ---- the open data CSV: every council area's score, no key needed ----
function parseCsv(text) {
  const rows = [];
  let field = '', row = [], quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; } else if (c === '"') quoted = false; else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(field); rows.push(row); field = ''; row = []; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.length > 1);
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}
const rowFor = (name) => state.rows.find((r) => norm(r.borough) === norm(name)) || null;

// The places the box answers by name (search(): council areas by rowFor, regions and cities by name), offered as the
// visitor types (2026-11-02, Bill: a search "like other websites", "without imposing on privacy concerns"), from the rows
// the page already holds, so a place name is not sent while typing. The start of a postcode is asked about (js/place-box.mjs). No rows,
// no places: the box still works, and still offers its examples.
const PLACE_EXAMPLES = () => [
  { value: byId('ans-example')?.dataset.pc || EXAMPLE.postcode, note: 'a postcode, under Heathrow\u2019s arrivals' },
  { value: 'Hounslow', note: 'a council area' },
  { value: 'Palo Alto', note: 'a Bay Area city' },
];
const setPlaces = byId('pc') && byId('pc-list')
  ? bindPlaceBox(byId('pc'), byId('pc-list'), PLACE_EXAMPLES(), (value) => {
    const box = byId('pc');
    box.value = value;
    engaged('place-pick');
    byId('check')?.requestSubmit();
  }, { lookup: postcodeCompletions })
  : () => {};
// News by email (Bill, 2026-11-22): the strip under the hero. Bound once; it sends nothing until its button.
wireNews(byId('news'), { apiBase: API_ROOT, count: (way) => engaged(way, { acts: false }) });
function fillPlaces() {
  const councils = new Set(state.rows.map((r) => r.borough).filter((n) => typeof n === 'string' && n.trim()));
  const regions = [...state.rows.map((r) => r.city_name), ...CITIES.map(([, n]) => n)].filter((n) => typeof n === 'string' && n.trim() && !councils.has(n));
  setPlaces([...[...councils].map((name) => ({ name, kind: 'Council area' })), ...[...new Set(regions)].map((name) => ({ name, kind: 'City region' }))]
    .sort((a, b) => a.name.localeCompare(b.name, 'en-GB')));
}

async function load() {
  // Read before boot: a deep-linked area or postcode rewrites the address on its way in.
  const wantFind = location.hash === '#find';
  // A plain visit gets the example answer; a link that asks for a place, or for Find areas, gets that instead.
  // Campaign tags do not count as asking (Reddit, the best channel, links with them).
  const asked = new URLSearchParams(location.search);
  const plain = !wantFind && !['city', 'postcode', 'borough'].some((k) => asked.get(k));
  // The example's lookups and planes files start now, beside the map's data, not after it: each is fetched once and kept, so
  // search() finds them answered. They used to queue behind the map, and the third tile behind the first two.
  if (plain) {
    const pc = byId('ans-example')?.dataset.pc || '';
    exampleAnswer();
    // The planes layer's steps too: the example's heading may lead with its planes only where the layer colours them.
    Promise.all([loadPlanes(pc), loadPlanesIndex(), layerSteps()]).catch(() => {});
  }
  const [extra, proc, rasters, csv, nycDoc, crossings] = await Promise.all([
    d3.json('/data/borough-extra.json'), d3.json('/data/flight-procedures.json'), d3.json('/data/aircraft-noise-rasters.json'),
    d3.text(CSV).catch(() => ''),
    // Optional like the CSV: without it New York's chip still draws, and its cards say "not scored".
    d3.json(US.nyc.data).catch(() => null),
    // Optional too: without it "avoid aircraft noise" counts every area as unknown on routes, never as a pass.
    d3.json(CROSSINGS).catch(() => null),
  ]);
  Object.assign(state, { extra, proc, rasters, nycDoc, rows: [...(csv ? parseCsv(csv) : []), ...(nycDoc?.rows || [])] });
  fillPlaces();
  state.crossings = crossings?.cities
    ? Object.fromEntries(Object.entries(crossings.cities).map(([k, v]) => [k, new Map(Object.entries(v).map(([n, c]) => [norm(n), c]))]))
    : null;
  readOsKey();
  renderChips();
  bindControls();
  bindFit();
  await bootFromQuery();
  // /#find opens the Find areas tab (the card's link, or a link sent to someone). Not engagement:
  // nobody has done anything yet.
  if (wantFind && !document.querySelector('.tabs[role="tablist"]')?.hidden) setTab('find', { counted: false, keepCard: true });
  // The map is drawn: from here a search runs at once (the submit handler), and this decides what runs now.
  booted = true;
  sayReady(true);
  const exampleText = byId('ans-example')?.dataset.pc || '';
  // What runs now. A search the visitor sent while the page loaded is their latest wish: it runs, after a deep link's own
  // (bootFromQuery, above), so it is the answer left on screen, and the example does not come. Otherwise a plain visit
  // opens on the example, unless the visitor has already done something else (search() refuses it then too). Not
  // awaited: the example arrives when its two lookups do, and however it ends (shown, failed, or overtaken by the
  // visitor) its frame gives way.
  if (early !== null) {
    const text = early;
    early = null;
    search(text);
  } else if (plain && !acted) search(exampleText, { example: true }).finally(endLoading);
  else endLoading();
}

function renderChips() {
  const box = byId('chips');
  if (!box) return;
  box.innerHTML = '';
  for (const [key, name] of CITIES) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = name; b.dataset.city = key; b.setAttribute('aria-pressed', 'false');
    // The Find list follows once the map has MOVED: show() sets the city only when its outlines
    // land, so syncing at once read the city being left (review 2026-10-15).
    b.addEventListener('click', () => { engaged('city'); closeCityMenu({ refocus: true }); setQuery({ city: key }); show(key).then(() => syncFindWhere(key)); });
    box.append(b);
  }
}
// "Map: London" (mock v8): a details element holding #chips. It opens by itself; closing it after a choice, on Escape
// and on a click elsewhere is what a menu is expected to do, and the only part that needs a script.
function closeCityMenu({ refocus = false } = {}) {
  const menu = byId('city-menu');
  if (!menu?.open) return;
  menu.open = false;
  if (refocus) menu.querySelector('summary')?.focus();
}
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') closeCityMenu({ refocus: true }); });
document.addEventListener('click', (ev) => { if (!ev.target.closest?.('#city-menu')) closeCityMenu(); });

// ?oskey= is read once and removed, so a key is never left in a link that gets
// shared or bookmarked. Anything that is not a plain token is ignored.
function readOsKey() {
  const given = new URLSearchParams(location.hash.slice(1)).get('oskey');
  const q = new URLSearchParams(location.search);
  const inQuery = q.has('oskey');
  if (given != null) {
    if (given === 'off') osKey.set('');
    else if (/^[A-Za-z0-9]{8,64}$/.test(given)) osKey.set(given);
  }
  if (given != null || inQuery) {
    q.delete('oskey');
    const s = q.toString();
    history.replaceState(null, '', s ? `?${s}` : location.pathname);
  }
  state.layers.streets = Boolean(osKey.get());
}

// ---- the URL: the same names the live map reads, so links carry across ----
async function bootFromQuery() {
  const q = new URLSearchParams(location.search);
  const city = (q.get('city') || '').toLowerCase().trim();
  const postcode = (q.get('postcode') || '').trim();
  const borough = (q.get('borough') || '').trim();
  const row = borough ? rowFor(borough) : null;
  // A council area names its own city: ?city=manchester&borough=Camden opens London.
  const start = row && isMapCity(row.city) ? row.city : isMapCity(city) ? city : 'london';
  // A link that names a city came for that city's map. (A postcode or council area
  // is shown by search() and selectBorough().)
  await show(start);
  if (postcode) {
    const input = byId('pc');
    // The answer's frame stays until the answer is drawn (load() ends it straight after, in the same frame), as for the
    // example: dropped at the search's start, a phone drew the map under an empty panel and the answer then pushed it
    // down the screen, one layout shift of 0.245 (audit M-13, 2026-12-17).
    if (input) { input.value = postcode; await search(postcode, { keepFrame: true }); }
  } else if (borough) {
    selectBorough(borough);
  }
}
function setQuery(parts) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(parts)) if (v) q.set(k, v);
  const s = q.toString();
  // #find keeps the Find areas tab open across a reload or a shared link (2026-10-14).
  history.replaceState(null, '', (s ? `?${s}` : location.pathname) + (findActive() ? '#find' : ''));
}

// ---- the map ----
// A US picture's frame is in web-mercator pixels at the zoom it was fetched at.
function frameBox(frame) {
  const [x0, y0, x1, y1] = frame.px;
  const n = 256 * 2 ** frame.zoom;
  const lonlat = (px, py) => [(px / n) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * py) / n))) * 180) / Math.PI];
  const [minLon, maxLat] = lonlat(x0, y0);
  const [maxLon, minLat] = lonlat(x1, y1);
  return { minLon, maxLon, minLat, maxLat };
}

async function loadNyc() {
  const [doc, proc, outlines, routes] = await Promise.all([
    state.nycDoc || d3.json(US.nyc.data).catch(() => null), d3.json(US.nyc.proc), d3.json(US.nyc.outlines), d3.json(US.nyc.routes),
  ]);
  state.nycDoc = doc;
  state.usProc = proc;
  // Replaces the Bay Area's, which may still be held from an earlier switch: drawRoutes()
  // reads state.usRoutes for whichever US city is on screen.
  state.usRoutes = routes;
  state.nycNoise = doc ? { png: `/data/${doc.noise.file}`, bbox: frameBox(doc.frame) } : null;
  return outlines;
}

async function loadBayArea() {
  const [places, proc, routes, front] = await Promise.all([
    d3.json(US.bayarea.places), d3.json(US.bayarea.proc), d3.json(US.bayarea.routes), d3.json(US.bayarea.front).catch(() => null),
  ]);
  state.usProc = proc;
  state.bayFront = front;
  state.usRoutes = routes;
  state.usPlaces = places;
  state.usNoise = { png: US.bayarea.noiseDir + places.noise.file, bbox: frameBox(places.frame) };
  // Shapefile rings wind the opposite way to what d3's spherical geometry
  // expects for holes, so these are drawn on the plane (see planarPath).
  const features = places.places
    .filter((p) => p.kind !== 'cdp')
    .map((p) => ({ type: 'Feature', properties: { name: p.name, county: p.county, planar: true }, geometry: { type: 'MultiPolygon', coordinates: p.rings.map((r) => [r]) } }));
  return { type: 'FeatureCollection', features };
}

const ringArea = (ring) => Math.abs(d3.sum(ring, (p, i) => { const q = ring[(i + 1) % ring.length]; return p[0] * q[1] - q[0] * p[1]; }));
// Each place's LARGEST ring only: San Francisco's outline includes the Farallon Islands, 45 km out to sea.
const mainRing = (f) => d3.greatest(f.geometry.coordinates, (poly) => ringArea(poly[0]))[0];

function fitTarget(fc) {
  // A plain bounding box, wound clockwise, which d3 fits without reading each ring.
  const pts = fc.features.flatMap(mainRing);
  const lons = pts.map((p) => p[0]), lats = pts.map((p) => p[1]);
  const a = Math.min(...lons), b = Math.max(...lons), c = Math.min(...lats), d = Math.max(...lats);
  return { type: 'Polygon', coordinates: [[[a, c], [a, d], [b, d], [b, c], [a, c]]] };
}

let showSeq = 0;
async function show(key, pin) {
  const seq = ++showSeq;
  const boroughs = key === 'bayarea' ? await loadBayArea() : key === 'nyc' ? await loadNyc() : await d3.json(`/data/${key}-boroughs.json`);
  // The latest request owns the map: an outline file that lands late must not
  // draw one city's council areas under another's routes and noise picture.
  if (seq !== showSeq) return;
  state.city = key;
  state.boroughs = boroughs;
  paintRamp(key);
  document.querySelectorAll('#chips button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.city === key)));
  // The switch says which map this is, and "Open the full map" opens the same one. Only a city the full map draws.
  const cityName = byId('city-name');
  if (cityName) cityName.textContent = CITIES.find(([k]) => k === key)?.[1] || cityName.textContent;
  const mapFull = byId('map-full');
  if (mapFull) mapFull.href = isMapCity(key) ? `${MAP_PATH}?city=${key}` : MAP_PATH;
  // The reset below ends a zoom, which re-tiles the street map: with no
  // projection it has nothing to tile, so the old city's tiles are not fetched.
  state.projection = null;
  if (state.zoom) svg.call(state.zoom.transform, d3.zoomIdentity);
  draw(pin);
}

// London's 2013 ONS file names its property LAD13NM; the live map's featureName() reads the same set.
const featureName = (f) => { const p = f.properties; return p.name || p.NAME || p.LAD13NM || p.LAD21NM || p.LAD24NM || ''; };

function draw(pin) {
  const [W, H] = size();
  hideTip();
  svg.attr('viewBox', `0 0 ${W} ${H}`).selectAll('*').remove();
  // Nothing floats over the map (front-page-v3): it fills its own box, with room for the city switch along the foot.
  const planar = state.boroughs.features.some((f) => f.properties.planar);
  const projection = d3.geoMercator().fitExtent(
    [[24, 24], [W - 24, H - 64]],
    planar ? fitTarget(state.boroughs) : state.boroughs,
  );
  state.projection = projection;
  state.pin = pin || null;
  const geoPath = d3.geoPath(projection);
  const planarPath = (f) =>
    f.geometry.coordinates
      .map((poly) => poly.map((ring) => 'M' + ring.map((pt) => projection(pt).map((v) => v.toFixed(1)).join(' ')).join('L') + 'Z').join(''))
      .join('');
  const path = (f) => (f.properties.planar ? planarPath(f) : geoPath(f));
  state.drawPath = path; // the fit outlines (applyFitMap) draw with the same path as the areas

  // Everything drawn sits in one group the zoom transforms.
  const view = svg.append('g').attr('class', 'view');
  // The noise picture is cut to the city's outline: DEFRA's London export reaches Gatwick,
  // and a lobe floating beside the map reads as a mistake.
  view.append('clipPath').attr('id', 'city-clip').selectAll('path').data(state.boroughs.features).join('path').attr('d', path);
  // The street-map trial sits under everything; drawStreets() fills it.
  view.append('g').attr('class', 'streets').style('pointer-events', 'none');
  view.append('g').selectAll('path').data(state.boroughs.features).join('path')
    .attr('class', 'boro').attr('d', path).attr('fill-rule', 'evenodd')
    .classed('is-selected', (d) => featureName(d) === state.selected)
    // A borough is a control: it opens the council area's card. role=img on the
    // svg would hide these from assistive tech, so the svg is a group instead.
    .attr('role', 'button').attr('tabindex', 0)
    .attr('aria-label', (d) => `${featureName(d)}: open its figures`)
    .on('mousemove', (ev, d) => showTip(ev, boroughTipHtml(d)))
    .on('mouseleave', hideTip)
    .on('focus', async (ev, d) => {
      const el = ev.currentTarget;
      const epoch = tipEpoch;
      // Tabbing to an area off a zoomed map brings it in first (M-16).
      await bringIntoView(el);
      // Not if focus moved on, or a hide came in while we waited (a tap's card opening: M-15).
      if (document.activeElement !== el || epoch !== tipEpoch) return;
      // The bbox is in view space; the tip is placed in screen space, so apply the zoom.
      const r = el.getBBox();
      const [x, y] = d3.zoomTransform(svg.node()).apply([r.x + r.width / 2, r.y + r.height / 2]);
      showTipAt(x, y, boroughTipHtml(d));
    })
    .on('blur', hideTip)
    .on('click', (ev, d) => { engaged('map'); selectBorough(featureName(d), { scroll: true }); })
    .on('keydown', (ev, d) => {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      ev.preventDefault();
      engaged('map');
      selectBorough(featureName(d), { scroll: true, focus: true });
    });

  const raster = state.city === 'london' ? LONDON_PNG : state.city === 'bayarea' ? state.usNoise : state.city === 'nyc' ? state.nycNoise : state.rasters.cities[state.city];
  if (raster) {
    const [x0, y0] = projection([raster.bbox.minLon, raster.bbox.maxLat]);
    const [x1, y1] = projection([raster.bbox.maxLon, raster.bbox.minLat]);
    view.append('image').attr('id', 'noise-image').attr('href', raster.png).attr('x', x0).attr('y', y0).attr('width', x1 - x0).attr('height', y1 - y0)
      .attr('preserveAspectRatio', 'none').style('mix-blend-mode', document.body.dataset.noiseBlend || 'multiply').attr('clip-path', 'url(#city-clip)').style('pointer-events', 'none')
      .style('display', state.layers.noise ? null : 'none');
  }
  markLayerCoverage('noise', Boolean(raster));
  // The areas that fit, outlined ABOVE the noise picture (applyFitMap fills it).
  view.append('g').attr('class', 'fit-outlines').style('pointer-events', 'none');

  // Routes are cut to the city's outline too: a departure runs 50 km to its
  // last waypoint, and a dozen of them crossing the whole hero read as noise.
  const lines = view.append('g').attr('class', 'lines').attr('clip-path', 'url(#city-clip)').style('display', state.layers.lines ? null : 'none');
  state.routes = [];
  const marks = view.append('g').attr('class', 'marks').style('pointer-events', 'none');
  const proc = isUs(state.city) ? state.usProc : state.proc;
  // A US city's lines come from its generated routes file (see US above); the
  // airports' marks still come from the FAA record below.
  const fromFile = isUs(state.city) ? state.usRoutes?.routes : null;
  let drawn = 0;
  for (const [code, ap] of Object.entries(proc.airports)) {
    if (!(ap.cities || []).includes(state.city)) continue;
    const name = AIRPORT_NAME[code] || ap.name || code;
    for (const [rwy, r] of fromFile ? [] : Object.entries(ap.runways)) {
      if (r.glide_deg == null || !r.thr) continue;
      const far = dest(r.thr[0], r.thr[1], r.true_brg + 180, (3000 * FT_KM) / Math.tan((r.glide_deg * Math.PI) / 180));
      const a = projection([r.thr[1], r.thr[0]]), b = projection(far);
      const html = `<b>${esc(name)} runway ${esc(rwy)}</b>Final approach on a ${r.glide_deg}&deg; glide path, aircraft descending towards the ${towards(r.true_brg)}, drawn from 3,000 ft down to the runway.`;
      lines.append('line').attr('class', 'final').attr('x1', a[0]).attr('y1', a[1]).attr('x2', b[0]).attr('y2', b[1]);
      state.routes.push({ pts: [a, b], html });
      drawn++;
    }
    for (const dep of fromFile ? [] : ap.departures || []) {
      if (!dep.waypoints || dep.waypoints.length < 2) continue;
      const html = `<b>${esc(name)} departure ${esc(dep.name)}</b>Published departure route from runway ${esc(dep.runway)}, heading ${towards(parseInt(dep.runway, 10) * 10)} at first.`;
      const pts = dep.waypoints.map(([la, lo]) => projection([lo, la]));
      lines.append('path').attr('class', 'departure').attr('d', 'M' + pts.map((pt) => pt.map((v) => v.toFixed(1)).join(' ')).join('L'));
      state.routes.push({ pts, html });
      drawn++;
    }
    const thr = Object.values(ap.runways).map((r) => r.thr).filter(Boolean);
    if (thr.length) {
      const p = projection([d3.mean(thr, (t) => t[1]), d3.mean(thr, (t) => t[0])]);
      marks.append('rect').attr('class', 'ap-box').attr('x', p[0] - 4).attr('y', p[1] - 4).attr('width', 8).attr('height', 8).attr('fill', '#f27d26').attr('stroke', '#141414');
      marks.append('text').attr('class', 'ap').attr('x', p[0] + 8).attr('y', p[1] - 6).text(code).append('title').text(name);
    }
  }
  if (fromFile) {
    for (const route of fromFile) {
      const pts = route.coordinates.map((c) => projection(c));
      lines.append('path').attr('class', route.kind).attr('d', 'M' + pts.map((pt) => pt.map((v) => v.toFixed(1)).join(' ')).join('L'));
      state.routes.push({ pts, html: routeTip(route) });
      drawn++;
    }
  }
  markLayerCoverage('lines', drawn > 0);
  if (pin) {
    const [px, py] = projection([pin.lon, pin.lat]);
    marks.append('circle').attr('class', 'pin-ring').attr('cx', px).attr('cy', py).attr('r', 9);
    marks.append('circle').attr('class', 'pin').attr('cx', px).attr('cy', py).attr('r', 4);
  }
  bindZoom(W, H);
  applyScale();
  drawStreets();
  applyFitMap();
}

// Web-mercator tiles under a d3 mercator. With the projection's default centre
// the world is 2*pi*k view pixels square, centred on its translate, so tile
// (x, y) at zoom z sits at a fixed place in view space and the zoom transform
// carries it with everything else. Re-tiled when a zoom ends, at the level
// whose tiles are nearest 256 px on screen.
const OS_CREDIT = byId('os-credit')?.textContent || '';
function drawStreets() {
  const key = osKey.get();
  // OS maps Great Britain only: the US cities keep their plain ground.
  const can = Boolean(key) && !isUs(state.city);
  const on = can && state.layers.streets;
  const b = byId('toggle-streets');
  if (b) {
    b.hidden = !key;
    b.disabled = Boolean(key) && !can;
    b.title = b.disabled ? 'Ordnance Survey maps Great Britain only' : '';
    b.setAttribute('aria-pressed', String(on));
  }
  svg.classed('has-streets', on);
  const credit = byId('os-credit');
  if (credit) { credit.hidden = !on; credit.textContent = OS_CREDIT; }
  const g = svg.select('.streets');
  if (g.empty() || !state.projection) return;
  g.selectAll('*').remove();
  if (!on) return;
  const [W, H] = size();
  const world = 2 * Math.PI * state.projection.scale();
  const [tx, ty] = state.projection.translate();
  const t = d3.zoomTransform(svg.node());
  const z = Math.max(OS_ZOOM[0], Math.min(OS_ZOOM[1], Math.round(Math.log2((world * t.k) / 256))));
  const n = 2 ** z, ts = world / n;
  const x0 = tx - world / 2, y0 = ty - world / 2;
  const [vx0, vy0] = t.invert([0, 0]), [vx1, vy1] = t.invert([W, H]);
  const index = (v, origin) => Math.max(0, Math.min(n - 1, Math.floor((v - origin) / ts)));
  const tiles = [];
  for (let x = index(vx0, x0); x <= index(vx1, x0); x++) {
    for (let y = index(vy0, y0); y <= index(vy1, y0); y++) tiles.push([x, y]);
  }
  if (tiles.length > OS_MAX_TILES) return;
  g.selectAll('image').data(tiles).join('image')
    .attr('href', ([x, y]) => `https://api.os.uk/maps/raster/v1/zxy/${OS_LAYER}/${z}/${x}/${y}.png?key=${encodeURIComponent(key)}`)
    .attr('x', ([x]) => x0 + x * ts).attr('y', ([, y]) => y0 + y * ts)
    // Half a view pixel of overlap hides the hairline between tiles at fractional sizes.
    .attr('width', ts + 0.5).attr('height', ts + 0.5).attr('preserveAspectRatio', 'none')
    // A refused key must not look like a plain map: say so where the credit is.
    .on('error', () => { if (credit) credit.textContent = 'The OS map could not load. Check the key.'; });
}

// A 1.8px line cannot be hovered, and a wide invisible twin of it STEALS the
// tap from the borough beneath (the first run of tests/preview-home.mjs could
// not click Hounslow through Heathrow's 27L approach). So routes have no hit
// area at all: the svg measures the pointer's distance to every drawn route
// and shows the route's tooltip when it is within a few pixels. Boroughs keep
// every click. Bubbles after the borough's own handler, so a near route wins.
const ROUTE_HOVER_PX = 7;
function routeNear(ev) {
  if (!state.layers.lines || !state.routes.length) return null;
  // The lines are clipped to the city's outline but state.routes keeps every
  // segment, so only a pointer over a council area can be over a drawn line.
  if (!ev.target.classList?.contains('boro')) return null;
  const r = svg.node().getBoundingClientRect();
  const t = d3.zoomTransform(svg.node());
  const [vx, vy] = t.invert([ev.clientX - r.left, ev.clientY - r.top]);
  let best = { d: Infinity, route: null };
  for (const route of state.routes) {
    for (let i = 0; i + 1 < route.pts.length; i++) {
      const [ax, ay] = route.pts[i], [bx, by] = route.pts[i + 1];
      const abx = bx - ax, aby = by - ay;
      const s = Math.max(0, Math.min(1, ((vx - ax) * abx + (vy - ay) * aby) / (abx * abx + aby * aby || 1)));
      const d = Math.hypot(vx - (ax + s * abx), vy - (ay + s * aby)) * t.k;
      if (d < best.d) best = { d, route };
    }
  }
  return best.d <= ROUTE_HOVER_PX ? best.route : null;
}
// A MOUSE HOVERS; A TAP OR A KEY OPENS THE CARD, which lists the routes across the area
// (routesFactHtml, below). There was a click handler here for "a tap near a route over water
// or open ground", and it could never fire: it returned on a tap over a council area, and
// routeNear() answers only over one, because the lines are clipped to the city's outline and
// take no pointer events (found 2026-10-09). Route explanations were a mouse's alone (M-15).
svg.on('mousemove.routes', (ev) => { const route = routeNear(ev); if (route) showTip(ev, route.html); })
  .on('mouseleave.routes', hideTip);

// ROUTES IN THE CARD (2026-10-09, audit 2026-10-05 M-15): the drawn routes that cross a council
// area, in the tooltip's own words, so a finger and a keyboard get what a mouse gets. Measured in
// view space, where the lines are drawn, never with d3's spherical tests (the Bay Area's rings do
// not suit them: see planarPath). Exact, not sampled: a route crosses if a point of it is inside,
// or a segment of it meets an edge.
const polygonsOf = (g) => (g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : []);
const side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
const overlap = (a, b, c, d, k) => Math.max(Math.min(a[k], b[k]), Math.min(c[k], d[k])) <= Math.min(Math.max(a[k], b[k]), Math.max(c[k], d[k]));
const meets = (a, b, c, d) => {
  const s1 = side(a, b, c), s2 = side(a, b, d);
  // On one line, they meet only where their extents overlap (every orientation test is 0 there).
  if (s1 === 0 && s2 === 0) return overlap(a, b, c, d, 0) && overlap(a, b, c, d, 1);
  return s1 * s2 <= 0 && side(c, d, a) * side(c, d, b) <= 0;
};
// Each ring's edges, closing it if the file did not, and never a zero-length edge (it would "meet"
// any segment whose LINE runs through its point).
const edgesOf = (ring) => ring.map((p, i) => [p, ring[(i + 1) % ring.length]]).filter(([p, q]) => p[0] !== q[0] || p[1] !== q[1]);
function routesAcross(f) {
  if (!f || !state.projection || !state.routes.length) return [];
  const polys = polygonsOf(f.geometry).map((poly) => poly.map((ring) => ring.map((p) => state.projection(p))));
  const all = polys.flat(2);
  if (!all.length) return [];
  const [x0, x1] = d3.extent(all, (p) => p[0]), [y0, y1] = d3.extent(all, (p) => p[1]);
  const rings = polys.flat();
  const edges = rings.flatMap(edgesOf);
  // INSIDE IS THE DRAWN FILL'S RULE: every `.boro` is painted with fill-rule evenodd, so a point is
  // inside when an odd number of rings hold it. One rule for every city: a Bay Area place makes each
  // shapefile ring its own polygon, holes included (14 of the 50 nest a ring in another, San Jose's
  // county pockets for one), and a UK area's holes are rings too. Checked 2026-10-09 against the
  // browser's isPointInFill on the drawn lines: every area of all 13 cities agrees bar Sunnyvale,
  // where SJC 12L runs 11 m inside it (exact, from the source data), under the 0.1 px the drawn
  // path is rounded to. The card is right there.
  const inside = (pt) => rings.reduce((n, ring) => n + d3.polygonContains(ring, pt), 0) % 2 === 1;
  const crosses = ({ pts }) => pts.slice(1).some((q, i) => {
    const p = pts[i];
    if (Math.max(p[0], q[0]) < x0 || Math.min(p[0], q[0]) > x1 || Math.max(p[1], q[1]) < y0 || Math.min(p[1], q[1]) > y1) return false;
    return inside(p) || inside(q) || edges.some(([c, d]) => meets(p, q, c, d));
  });
  // Say each tooltip once: a US departure can be drawn more than once (SFO's CIITY3 three times)
  // under one tooltip that names the procedure only. Oakland lists 14, from 17 lines.
  return [...new Set(state.routes.filter(crosses).map((r) => r.html))];
}
// WHAT THE RECORD DOES NOT DRAW, in one set of words for the postcode answer and the area card:
// a route the data lacks must never read as one that is not there (audit 2026-10-05 M-7, and
// 2026-10-09 M-4, where Trafford, Salford, Bolton and Charnwood read "None of the routes on this
// map crosses it" under Manchester's and East Midlands' undrawn departures).
function routeGap(code, method) {
  const name = AIRPORT_NAME[code] || code;
  return {
    none: `Departure routes: none published for ${name}.`,
    conventional: `Departure routes: ${name}'s are published only as charts and are not drawn here.`,
    'not-drawn': `Routes: ${name}'s are not drawn here.`,
  }[method] || '';
}
// The gaps of every airport whose runway lies within AIRPORT_SCOPE_KM of the area, nearest first:
// the postcode answer's scope, measured from the area's NEAREST point, because a departure can
// cross any part of it and the centre of a large district can sit outside the scope its edge is in.
function routeGapsNear(f) {
  const proc = isUs(state.city) ? state.usProc : state.proc;
  const pts = polygonsOf(f?.geometry).flat(2);
  if (!proc || !pts.length) return [];
  const pl = plane(d3.mean(pts, (p) => p[1]), d3.mean(pts, (p) => p[0]));
  const xy = pts.map(([lon, lat]) => pl.xy(lat, lon));
  const gaps = [];
  for (const [code, ap] of Object.entries(proc.airports)) {
    const text = routeGap(code, ap.departures_method);
    if (!text) continue;
    let d = Infinity;
    for (const [rwy, r] of Object.entries(ap.runways)) {
      const other = ap.runways[reciprocal(rwy)] || r;
      if (!r.thr || !other.thr) continue;
      const a = pl.xy(...r.thr), b = pl.xy(...other.thr);
      for (const p of xy) d = Math.min(d, closest(p, a, b).d);
    }
    if (d <= AIRPORT_SCOPE_KM) gaps.push({ d, text });
  }
  return gaps.sort((x, y) => x.d - y.d).map((g) => g.text);
}
// For scripts/build_area_route_crossings.mjs: draw each UK region the map holds and count, per council area,
// the routes on the map that cross it, with routesAcross() itself. Never called by the page.
export async function routeCrossingsByCity() {
  const out = {};
  for (const [key] of CITIES) {
    if (isUs(key)) continue;
    await show(key);
    if (state.city !== key) throw new Error(`the map did not draw ${key}`);
    out[key] = Object.fromEntries(state.boroughs.features.map((f) => [featureName(f), routesAcross(f).length]));
  }
  return out;
}
function routesFactHtml(f) {
  if (!f || !state.routes.length) return '';
  const tips = routesAcross(f);
  const n = tips.length;
  const gaps = routeGapsNear(f).map(esc).join(' ');
  // Never "no aircraft here": stack-to-final is radar-vectored and deliberately not drawn.
  const dd = n
    ? `<details class="routes-across"><summary>${n} ${n === 1 ? 'route on this map crosses' : 'routes on this map cross'} it</summary><ul>${tips.map((h) => `<li>${h}</li>`).join('')}</ul></details>${gaps ? `<p class="route-gaps">${gaps}</p>` : ''}`
    : `None of the routes on this map crosses it. Aircraft can still fly over: the paths air traffic control gives by radar are not published, so they are not drawn.${gaps ? ` ${gaps}` : ''}`;
  return `<div><dt>Flight routes</dt><dd>${dd}</dd></div>`;
}

// A Bay Area route's tooltip, from its record in data/us-bayarea-routes.json. The
// rules it states are the page builder's: departures are cut at DEPARTURE_KM (30 km,
// "beyond this a departing aircraft is high") and an arrival starts where the FAA
// first allows 10,000 ft or lower (ARRIVAL_TOP_FT), both in build_bay_area_page.py.
function routeTip(route) {
  const name = esc(AIRPORT_NAME[route.airport] || route.airport);
  if (route.kind === 'final') {
    return `<b>${name} runway ${esc(route.runway)}</b>Final approach on a ${route.glide_deg}&deg; glide path, aircraft descending towards the ${towards(route.bearing)}, drawn from 3,000 ft down to the runway.`;
  }
  if (route.kind === 'departure') {
    return `<b>${name} departure ${esc(route.procedure)}</b>Published departure route, drawn for its first 30 km: beyond that a departing aircraft is high.`;
  }
  return `<b>${name} arrival ${esc(route.procedure)}</b>Published arrival route via ${esc((route.via || []).join(', '))}, drawn from where the FAA first allows aircraft at 10,000 ft or lower to where the published route ends.`;
}

function boroughTipHtml(d) {
  const name = featureName(d);
  if (d.properties.planar) return `<b>${esc(name)}</b>${esc(d.properties.county)} County. Click for the nearest runway.`;
  const row = rowFor(name);
  const x = (state.extra[state.city] || {})[name] || {};
  const bits = [];
  if (row && row.score !== '') bits.push(`Underflight score ${esc(row.score)} of 10`);
  if (x.roadNoiseAboveWhoPct != null) bits.push(`${Math.round(x.roadNoiseAboveWhoPct)}% of postcodes over WHO's road-noise guideline`);
  bits.push('Click for the council area\'s figures');
  return `<b>${esc(name)}</b>${bits.join('<br>')}`;
}
function showTip(ev, html) {
  const r = svg.node().getBoundingClientRect();
  showTipAt(ev.clientX - r.left, ev.clientY - r.top, html);
}
function showTipAt(x, y, html) {
  if (!tip) return;
  const r = svg.node().getBoundingClientRect();
  tip.innerHTML = html;
  tip.style.display = 'block';
  tip.style.left = `${Math.max(0, Math.min(x + 14, r.width - 270))}px`;
  tip.style.top = `${Math.max(0, Math.min(y + 14, r.height - 80))}px`;
}
// Every hide also CANCELS a tooltip still waiting to appear. A council area's focus
// handler awaits bringIntoView() before it shows its tip, so a hide that lands during
// that wait (a tap's card opening, M-15) would otherwise be undone when it wakes.
let tipEpoch = 0;
function hideTip() {
  tipEpoch++;
  if (tip) tip.style.display = 'none';
}

// A toggle for a layer the city does not have is disabled and says so, the way
// the live map's legend measures "(NO DATA)" from what the render produced.
function markLayerCoverage(layer, has) {
  const b = byId(`toggle-${layer}`);
  if (!b) return;
  b.disabled = !has;
  b.title = has ? '' : 'Not published for this city';
}

// ---- zoom: buttons on every device, drag with a mouse, ctrl+wheel; a finger
// scrolls the page, as it must on a phone whose hero is half the screen ----
function bindZoom(W, H) {
  if (!state.zoom) {
    state.zoom = d3.zoom().scaleExtent([1, ZOOM_MAX])
      .filter((ev) => (ev.type === 'wheel' ? ev.ctrlKey || ev.metaKey : ev.type.startsWith('touch') ? false : !ev.button))
      .on('zoom', (ev) => {
        state.k = ev.transform.k;
        svg.select('.view').attr('transform', ev.transform);
        applyScale();
        hideTip();
      })
      .on('end', drawStreets);
    svg.call(state.zoom).on('dblclick.zoom', null);
  }
  state.zoom.translateExtent([[0, 0], [W, H]]).extent([[0, 0], [W, H]]);
  const t = d3.zoomTransform(svg.node());
  svg.select('.view').attr('transform', t);
  state.k = t.k;
}
// Marks and labels keep their on-screen size whatever the zoom; strokes do the
// same through vector-effect in the CSS.
function applyScale() {
  const k = state.k || 1;
  svg.selectAll('.ap').attr('font-size', `${12 / k}px`);
  svg.selectAll('.ap-box').attr('width', 8 / k).attr('height', 8 / k).attr('transform', `translate(${4 - 4 / k} ${4 - 4 / k})`);
  svg.selectAll('.pin').attr('r', 4 / k);
  svg.selectAll('.pin-ring').attr('r', 9 / k);
  const reset = byId('zoom-reset');
  if (reset) reset.disabled = k === 1;
}
// A zoomed map cannot be dragged by a finger (a finger scrolls the page, which
// a phone whose hero is half the screen needs) or by a key, so the map moves to
// the council area instead (audit 2026-10-05 M-16, WCAG 2.5.7: 13 of London's
// 33 were off the box after three zoom-ins at 390 wide). Tabbing to an area off
// the box brings it in; opening one centres it, so tapping an area at the edge
// is how a finger moves the map. Resolves when the map has stopped moving.
function bringIntoView(el, { centre = false } = {}) {
  if (!state.zoom || !el) return Promise.resolve();
  const t = d3.zoomTransform(svg.node());
  if (t.k <= 1) return Promise.resolve();
  const [W, H] = size();
  const box = { x0: 0, y0: 0, x1: W, y1: H };
  const r = el.getBBox();
  const cx = r.x + r.width / 2;
  const cy = r.y + r.height / 2;
  const [sx, sy] = t.apply([cx, cy]);
  if (!centre && sx >= box.x0 && sx <= box.x1 && sy >= box.y0 && sy <= box.y1) return Promise.resolve();
  return svg.transition().duration(250)
    .call(state.zoom.translateTo, cx, cy, [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2])
    .end().catch(() => {});
}
function zoomBy(f) {
  if (!state.zoom) return;
  svg.transition().duration(250).call(state.zoom.scaleBy, f);
}

function bindControls() {
  byId('zoom-in')?.addEventListener('click', () => zoomBy(ZOOM_STEP));
  byId('zoom-out')?.addEventListener('click', () => zoomBy(1 / ZOOM_STEP));
  byId('zoom-reset')?.addEventListener('click', () => svg.transition().duration(250).call(state.zoom.transform, d3.zoomIdentity));
  for (const layer of ['noise', 'lines']) {
    const b = byId(`toggle-${layer}`);
    if (!b) continue;
    b.setAttribute('aria-pressed', String(state.layers[layer]));
    b.addEventListener('click', () => {
      state.layers[layer] = !state.layers[layer];
      b.setAttribute('aria-pressed', String(state.layers[layer]));
      svg.select(layer === 'noise' ? '#noise-image' : '.lines').style('display', state.layers[layer] ? null : 'none');
    });
  }
  byId('toggle-streets')?.addEventListener('click', () => {
    state.layers.streets = !state.layers.streets;
    drawStreets();
  });
  byId('borough-close')?.addEventListener('click', () => closeBorough(true));
  // Escape closes the card and puts focus back where the card came from: the
  // council area that opened it, or the search box. It closed the card and
  // left focus on <body>, so a keyboard user restarted from the header
  // (audit 2026-10-05 M-17). Close (the button) keeps its tested rule: the
  // search box.
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    hideTip();
    const card = byId('borough');
    const wasOpen = card?.classList.contains('is-open');
    const inCard = card?.contains(document.activeElement);
    const name = state.selected;
    closeBorough(false);
    if (wasOpen && (inCard || document.activeElement === document.body)) focusAfterCard(name, { fromEscape: true });
  });
  window.addEventListener('resize', () => { if (state.boroughs) draw(state.pin); });
}

// ---- the council-area card: the open data CSV's row for the borough ----
const COMPONENTS = [['quiet', 'Quiet skies'], ['afford', 'Affordability'], ['growth', 'Growth'], ['live', 'Liveability'], ['env', 'Environment']];
// The facts under the score, in the order they are read. Each is a label, the
// CSV column, and how to print it; a blank cell prints as "not published"
// rather than as a number.
const CARD_FACTS = [
  ['Average price', 'avg_price_gbp', (v, r) => `£${Number(v).toLocaleString('en-GB')} (${r.price_vintage})`],
  // New York's rows (scripts/build_nyc_front.py) carry dollars, not pounds. A row LACKING a
  // column skips its line (every CSV row has all the UK columns; New York's have only what
  // the API publishes there); a BLANK one still says "not published".
  ['Average price', 'avg_price_usd', (v) => `$${Number(v).toLocaleString('en-US')} (curated borough median)`],
  ['Crime', 'crime_per_1000', (v) => `${v} offences per 1,000 people a year`],
  ['Road noise', 'road_noise_above_who_pct', (v) => `${v}% of postcodes over the WHO guideline (53 dB)`],
  // The ratio is the WORSE of the two pollutants, so it is claimed for neither; some rows hold it without the concentrations.
  ['Air quality', 'air_quality_who_ratio', (v, r) => `${v}× the WHO guideline, on the worse of NO₂${ugm3(r.no2_ugm3)} and fine particles${ugm3(r.pm25_ugm3)}`],
  ['Flood risk', 'flood_medium_or_high_pct', (v) => `${v}% of postcodes at medium or high risk from rivers or the sea`],
  ['Rail or tram', 'rail_within_800m_pct', (v) => `${v}% of postcodes within 800 m of a station`],
];

function selectBorough(name, opts = {}) {
  const f = state.boroughs?.features.find((x) => norm(featureName(x)) === norm(name));
  const row = rowFor(name);
  if (!f && !row) return false;
  state.selected = f ? featureName(f) : row.borough;
  svg.selectAll('.boro').classed('is-selected', (d) => featureName(d) === state.selected);
  // On a zoomed map, the area opened moves to the middle (M-16).
  bringIntoView(svg.selectAll('.boro').filter((d) => featureName(d) === state.selected).node(), { centre: true });
  byId('answer')?.classList.remove('is-open');
  clearExampleTiles();
  // A ZIP search opens its city's card WITH the ZIP's pin; any other way in, the pin's answer has closed.
  if (!opts.zip) clearPin();
  // The tooltip goes with the tap that opened the card: it was left on the map,
  // 260x105 px, until the next tap (audit 2026-10-05 M-15).
  hideTip();
  const card = byId('borough');
  if (!card) return true;
  // Where Escape returns focus to (M-17): whatever had it, unless that was nothing.
  state.opener = document.activeElement !== document.body ? document.activeElement : null;
  openCard(f?.properties.planar ? placeCardHtml(f, opts.zip) : boroughCardHtml(row || { borough: name, city: state.city }, f),
    { announce: !(opts.focus || opts.quiet) });
  setQuery(opts.zip ? { city: state.city, postcode: opts.zip.code } : { city: row ? row.city : state.city, borough: state.selected });
  if (opts.scroll && window.matchMedia(STACKED).matches) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  // Wide, the map holds still beside the column, so a reader can tap it after scrolling down a long answer or list. The
  // card is shorter than what it replaces: without this, the hero would leave the screen and the card with it.
  else if (!window.matchMedia(STACKED).matches && hero && hero.getBoundingClientRect().top < 0) {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    hero.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
  }
  if (opts.focus) card.querySelector('h2')?.focus();
  return true;
}
function openCard(html, { announce = true } = {}) {
  const card = byId('borough');
  if (!card) return;
  // In the panel the reader is on (M-14): the selected tab's panel holds it, so that panel stays shown.
  const home = [...document.querySelectorAll('.panel [role="tabpanel"]')].find((p) => !p.hidden);
  if (home && card.parentElement !== home) home.appendChild(card);
  // Read once (M-15): when focus moves to its heading, focus reads the card, so the region stays quiet.
  card.setAttribute('aria-live', announce ? 'polite' : 'off');
  card.innerHTML = html;
  // A Bay Area city's card carries its headline (its h2's data-lead): the hero's heading says it while the card is open.
  card.dataset.lead = card.querySelector('h2[data-lead]')?.dataset.lead || '';
  // ...and #lead-said says it, as it says a postcode's lead (audit M-7, 2026-11-27): the heading changed silently, and
  // focus goes to the card's h2, which holds the city's name, not its headline.
  if (card.dataset.lead) {
    const said = byId('lead-said');
    if (said) said.textContent = `${card.dataset.lead}.`;
  }
  card.classList.add('is-open');
  // Option C: a card takes the answer's place, so no lead is on its way for this heading any more.
  waitLead(false);
  panelState();
  card.querySelector('#borough-close')?.addEventListener('click', () => closeBorough(true));
}
// The pin marks the postcode whose answer is open. When that answer closes the
// pin goes with it, or the next answer (a postcode no city covers draws none of
// its own) is read against the last search's spot.
function clearPin() {
  state.pin = null;
  svg.selectAll('.pin, .pin-ring').remove();
}
function closeBorough(refocus) {
  const card = byId('borough');
  if (!card?.classList.contains('is-open')) return;
  const name = state.selected;
  card.classList.remove('is-open');
  panelState();
  state.selected = null;
  svg.selectAll('.boro').classed('is-selected', false);
  setQuery({ city: state.city });
  if (refocus) focusAfterCard(name);
}
// Where focus goes when a card closes: what opened it, if that is still on the page and
// not in a hidden panel; on the Find tab, else the same area's row, else the tab itself;
// on the postcode tab, the search box. Never into a hidden panel: #pc sits in
// #panel-check, hidden while Find is open, and focusing it left a keyboard user on
// <body> once a list rebuild had detached the row that opened the card (review 2026-10-15).
function focusAfterCard(name, { fromEscape = false } = {}) {
  const opener = state.opener;
  const openerOk = Boolean(opener?.isConnected && !opener.closest('[hidden]'));
  if (findActive()) {
    if (openerOk) return opener.focus();
    const row = name && [...document.querySelectorAll('#fit-list .find-row')].find((li) => li.dataset.name === norm(name));
    return (row?.querySelector('button[data-borough]') || byId('tab-find'))?.focus();
  }
  // The postcode tab keeps its two tested rules: Escape goes back to what opened the card
  // (M-17), the Close button to the search box.
  return (fromEscape && openerOk ? opener : byId('pc'))?.focus();
}
// Once there is a result the question makes way for it: the panel's heading
// shrinks and the lead and examples hide, so the answer stays on one screen
// (the measured reason v2 was chosen).
function panelState() {
  const panel = byId('answer')?.closest('.panel') || byId('borough')?.closest('.panel');
  if (!panel) return;
  panel.classList.toggle('has-result', Boolean(byId('answer')?.classList.contains('is-open') || byId('borough')?.classList.contains('is-open')));
  // Option C: the heading says the answer's lead only while that answer is what the panel shows.
  syncLead();
}
const closeButton = '<button type="button" id="borough-close" class="close" aria-label="Close">&times;</button>';
// The five component rows of a card, one holder for the council-area card and the Bay Area's.
function scoreBarsHtml(row) {
  return COMPONENTS.map(([k, label]) => {
    const v = fmt1(row[k]);
    return v == null
      ? `<div class="row"><span>${label}</span><span class="bar"></span><span class="val">not scored</span></div>`
      : `<div class="row"><span>${label}</span><span class="bar"><i style="width:${Number(v) * 10}%"></i></span><span class="val">${v} / 10</span></div>`;
  }).join('');
}
function boroughCardHtml(row, f) {
  const cityName = row.city_name || CITY_NAME[row.city] || '';
  const onMap = Boolean(f);
  const bars = scoreBarsHtml(row);
  const facts = CARD_FACTS.filter(([, col]) => col in row).map(([label, col, print]) => {
    const v = row[col];
    return `<div><dt>${label}</dt><dd>${v === '' || v == null ? 'not published for this area' : esc(print(v, row))}</dd></div>`;
  }).join('');
  const score = fmt1(row.score);
  const links = [
    row.ons_code ? `<a href="/area/${esc(row.city)}/${slug(row.borough)}/">Full scorecard</a>` : row.area_page ? `<a href="${esc(row.area_page)}">Full scorecard</a>` : '',
    onMap ? `<a href="${MAP_PATH}?city=${esc(row.city)}&amp;borough=${encodeURIComponent(row.borough)}">Open on the full map</a>` : '',
  ].filter(Boolean).join(' &middot; ');
  return `${closeButton}
    <h2 tabindex="-1">${esc(row.borough)}</h2>
    <p class="where">${row.city === 'nyc' ? 'Borough of' : 'Council area in'} ${esc(cityName)}${onMap ? '' : '. Not on the map: figures only'}.</p>
    ${score == null ? '<p class="score"><span>Not scored: too few inputs</span></p>' : `<p class="score"><strong>${score}</strong><span>Underflight score out of 10, balanced weighting, method ${esc(row.methodology_version)}</span></p>`}
    <div class="rows">${bars}</div>
    <dl class="facts">${facts}${routesFactHtml(f)}</dl>
    ${row.note ? `<p class="where">${esc(row.note)}</p>` : ''}
    <p class="more">${links}</p>`;
}
// A Bay Area city's card (2026-11-07: scored, Bill's call): the engine's score and its five components, the
// US-scales line, then each input in words with its source and year, all from data/us-bayarea-front.json (never
// typed here), then the flight-path facts it always had.
function bayScoreHtml(row, zip) {
  const score = fmt1(row.score);
  const scoredAs = zip?.cityMajority ? `<p class="where">ZIP ${esc(zip.code)} is scored as ${esc(row.borough)}, where half or more of its residents live.</p>` : '';
  return `<p class="score"><strong>${score}</strong><span>Underflight score out of 10, balanced weighting, method ${esc(row.methodology_version)}</span></p>
    <p class="where">${esc(state.bayFront.us_scales)}</p>${scoredAs}
    <div class="rows">${scoreBarsHtml(row)}</div>`;
}
const bayInputsHtml = (row) =>
  row.facts.map(([label, figure, source]) => `<div><dt>${esc(label)}</dt><dd>${esc(figure)} <small>${esc(source)}</small></dd></div>`).join('');
// THE ANSWER FIRST, ON US SCALES (Bill's pick A, 2026-11-26; mock-up claude.ai/artifact/EqrNDgsAhwsrPo51KMAMcE): a Bay Area
// city's card opens on its headline (the hero's h1, as a UK postcode's does), then each US share against California's own
// figure, a bar from a true zero to double California's (the US scale's 0) with California marked in the middle, then
// tiles, the score, and every input with its source and year folded under "All the detail". The headline and the
// comparisons are the row's `answer`, written by build_bayarea_records.py: the full map and the area page say the same.
const VS_CA_LABEL = { road: 'Road noise, 45 dB or louder', crime: 'Crime, per 1,000 a year', flood: 'In the 1% flood zone' };
const VS_CA_FACT = { road: 'Road noise', crime: 'Crime', flood: 'Flood risk' };
function bayCompareHtml(row) {
  const cs = row.answer?.compare || [];
  if (!cs.length) return '';
  const rows = cs.map((c) => {
    const fig = (v) => `${v}${c.unit}`;
    const width = Math.min(100, (c.value / (2 * c.anchor)) * 100);
    const few = c.few ? '; few residents, so it reads high' : '';
    return `<div class="row"><span>${esc(VS_CA_LABEL[c.key])}</span><span class="bar" role="img" aria-label="${esc(`${row.borough} ${fig(c.value)}; California as a whole ${fig(c.anchor)}`)}"><i style="width:${width}%"></i><b style="left:50%"></b></span><span class="val">${esc(fig(c.value))}<small>California ${esc(fig(c.anchor))}${few}</small></span></div>`;
  }).join('');
  const sources = cs.map((c) => row.facts.find(([label]) => label === VS_CA_FACT[c.key])?.[2]).filter(Boolean);
  return `<div class="rows vs-ca">${rows}</div>
    <p class="where vs-ca-key">The line is California as a whole, the figure each US scale is set against.${sources.length ? ` ${esc(sources.join('; '))}.` : ''}</p>`;
}
const titleWord = (w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : '');
function bayGlanceHtml(row) {
  const g = row.glance || {};
  // The verdict is said in the words too (audit I-5, 2026-11-27): data-fig is drawn by CSS with empty alt text, so a
  // screen reader never heard "Poor" or "Low". The Nearby tiles can rely on CSS alone because their words carry the figure.
  const fact = (fig, k, text) => `<div class="fact" data-fig="${esc(fig)}"><span class="k">${esc(k)}<span class="vh">: ${esc(fig)}.</span></span><span>${esc(text)}</span></div>`;
  const priceSaid = row.facts.find(([label]) => label === 'Median home value');
  const tiles = [
    g.transport ? fact(titleWord(g.transport), 'Rail access', 'The share of residents within 800 m of a rail, metro or light-rail station') : '',
    g.impact ? fact(titleWord(g.impact), 'Aircraft noise', "Estimated from the FAA's published routes over the city's residents, not measured") : '',
    g.price && priceSaid ? fact(g.price, 'Home value', `Median ${priceSaid[1]} (${priceSaid[2]})`) : '',
  ].join('');
  return tiles ? `<div class="nearby bay-glance"><h3>At a glance</h3>${tiles}</div>` : '';
}
function placeCardHtml(f, zip) {
  const name = featureName(f);
  const ring = mainRing(f);
  const lat = d3.mean(ring, (p) => p[1]), lon = d3.mean(ring, (p) => p[0]);
  const near = nearestRunway(state.usProc, lat, lon);
  const row = state.bayFront?.rows.find((r) => r.borough === name);
  const lead = row?.answer?.lead || '';
  const facts = `<dl class="facts">${row ? bayInputsHtml(row) : ''}${zip ? zipFactsHtml(zip) : airfieldFactHtml(lat, lon, 'the city centre')}<div><dt>Nearest of SFO, OAK and SJC</dt><dd>${near ? esc(`${near.name} ${near.rwy}, ${km(near.dist)} to the ${near.dir} of the city centre`) : `none within ${AIRPORT_SCOPE_KM} km`}</dd></div>${routesFactHtml(f)}</dl>`;
  return `${closeButton}
    <h2 tabindex="-1"${lead ? ` data-lead="${esc(lead)}"` : ''}>${esc(name)}</h2>
    <p class="where">${esc(f.properties.county)} County, California.${row ? '' : ' Its score could not be loaded just now.'}</p>
    ${row ? `${bayCompareHtml(row)}${bayGlanceHtml(row)}<h3 class="bay-score-h">Its Underflight score</h3>${bayScoreHtml(row, zip)}` : ''}
    ${row ? `<details class="ans-fold bay-detail"><summary data-hint="Every figure with its source and year, and the flight paths">All the detail</summary>${facts}</details>` : facts}
    <p class="more">${row ? `<a href="${esc(row.area_page)}">Full scorecard</a> &middot; ` : ''}<a href="${MAP_PATH}?city=bayarea&amp;borough=${encodeURIComponent(name)}">Open on the full map</a> &middot; <a href="/bay-area/">The Bay Area page</a></p>`;
}
// The routes on the map are SFO's, OAK's and SJC's, but the FAA holds 23 more
// airfields round the bay, and a card that named only the three told Livermore
// "none within 30 km" with its own airport 5.5 km away (audit 2026-10-05 I-2).
// The list is the one the Bay Area page reads: FAA airport records, any size.
// Airport reference points, so the distance is to the airfield, not a runway.
const FAA_WORDS = { Muni: 'Municipal', Exec: 'Executive', Intl: 'International', Fld: 'Field', Rgnl: 'Regional' };
// As airfield_name() in scripts/build_bay_area_page.py: the FAA record's name
// field is 30 characters, so a name that fills it ends in a fragment.
function airfieldName(raw) {
  const words = raw.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()).split(/\s+/);
  if (raw.length >= 30) words.pop();
  return words.map((w) => FAA_WORDS[w] || (w === 'Of' || w === 'The' ? w.toLowerCase() : w)).join(' ');
}
function nearestAirfield(lat, lon) {
  const fields = state.usPlaces?.airfields;
  if (!fields?.length) return null;
  const pl = plane(lat, lon);
  const best = d3.least(fields.map((a) => ({ a, v: pl.xy(...a.ref) })), (x) => Math.hypot(...x.v));
  const dist = Math.hypot(...best.v);
  return dist > AIRPORT_SCOPE_KM ? null : { name: airfieldName(best.a.name), ident: best.a.ident, dist, dir: compass(best.v) };
}
function airfieldFactHtml(lat, lon, from) {
  const a = nearestAirfield(lat, lon);
  const text = a ? `${a.name} (${a.ident}), ${km(a.dist)} to the ${a.dir} of ${from}` : `none within ${AIRPORT_SCOPE_KM} km`;
  return `<div><dt>Nearest airfield</dt><dd>${esc(text)} <small>any size, FAA records</small></dd></div>`;
}
// A ZIP is a Census ZIP area, named by where its RESIDENTS live (Bill, 2026-10-23; scripts/build_bayarea_zips.py
// writes this file and the API's table, so the two name the same city): 94301 is Palo Alto, 94010 is 71%
// Burlingame though its land is mostly Hillsborough's. It opens a city only when half or more of its residents
// live there (`cityMajority`), and the words always say the share. The same words as the full map's (index.html).
function zipShareText(zip) {
  const where = zip.kind === 'cdp' ? `${zip.place}, an unincorporated community` : zip.place;
  const rest = (zip.others || []).map(([name, share]) => `${Math.round(share * 100)}% in ${name}`).join('; ');
  if (zip.share >= 0.9 && !rest) return `In ${where}.`;
  return `${Math.round(zip.share * 100)}% of its residents live in ${where}${rest ? `; ${rest}` : ''}.`;
}
function zipFactsHtml(zip) {
  return `<div><dt>ZIP ${esc(zip.code)}</dt><dd>${esc(zip.place ? zipShareText(zip) : 'In no city.')} <small>US Census, 2020</small></dd></div>
    <div><dt>At its centre</dt><dd>${esc(routesText(state.usProc, zip.lat, zip.lon))}</dd></div>
    ${airfieldFactHtml(zip.lat, zip.lon, 'its centre')}`;
}
// A ZIP area that lies in no city we hold still has a centre and a nearest runway.
function zipCardHtml(zip) {
  return `${closeButton}
    <h2 tabindex="-1">ZIP ${esc(zip.code)}</h2>
    <p class="where">${esc(zip.county)} County, California. No city holds half of its residents, so it takes no city's score.</p>
    <dl class="facts">${zipFactsHtml(zip)}</dl>
    <p class="more"><a href="/bay-area/">The Bay Area page</a></p>`;
}

// ---- runway geometry for a point: the report generators' own arithmetic ----
function nearestRunway(proc, lat, lon) {
  const pl = plane(lat, lon);
  const near = routesNear(proc, pl, AIRPORT_SCOPE_KM);
  const ap = near.scope[0];
  if (!ap) return null;
  // The nearest END of the nearest strip names the runway; the strip distance is the figure.
  let best = null;
  for (const [rwy, r] of Object.entries(proc.airports[ap.code].runways)) {
    const d = Math.hypot(...pl.xy(...r.thr));
    if (!best || d < best.d) best = { rwy, d };
  }
  return { code: ap.code, name: AIRPORT_NAME[ap.code] || proc.airports[ap.code].name || ap.code, rwy: best.rwy, dist: ap.dist, dir: compass(ap.q) };
}
// Plain text: its one caller sets textContent, so escaping here would print the entities.
function routesText(proc, lat, lon) {
  const pl = plane(lat, lon);
  const near = routesNear(proc, pl, AIRPORT_SCOPE_KM);
  const ap = near.scope[0];
  // "On the map", not "nearest runway": the record holds the airports whose
  // routes are drawn, and a smaller airfield can be nearer (audit 2026-10-05 I-2).
  if (!ap) return `No airport on the map within ${AIRPORT_SCOPE_KM} km.`;
  const name = AIRPORT_NAME[ap.code] || ap.code;
  const under = finalOverhead(near.finals); // the full map's "Plane altitude" uses the same rule (A1)
  // ...and the same runways with no glide path on record (audit 2026-10-09 I-5).
  const unglided = under ? null : unglidedOverhead(near.unglided);
  const nearestFinal = near.finals.sort((a, b) => a.dist - b.dist)[0];
  // An airport held for its runway alone (LGW, STN, LTN: method 'not-drawn') is not drawn, so it is not
  // "on the map" (audit 2026-10-09 M-5); the route-gap line below says its routes are not drawn.
  const where = ap.method === 'not-drawn' ? 'Nearest airport' : 'Nearest airport on the map';
  const parts = [`${where}: ${name}, ${km(ap.dist)} to the ${compass(ap.q)}.`];
  if (under) {
    parts.push(`Under the ${AIRPORT_NAME[under.code] || under.code} ${under.rwy} final approach, ${under.dist < 0.05 ? 'on the centreline' : `${km(under.dist)} from the centreline`}, aircraft at about ${roundFt(under.heightFt).toLocaleString('en-GB')} ft here.`);
  } else if (unglided) {
    parts.push(`In line with ${AIRPORT_NAME[unglided.code] || unglided.code} runway ${unglided.rwy}, ${unglided.dist < 0.05 ? 'on its extended centreline' : `${km(unglided.dist)} from its extended centreline`}: the record gives no glide path for it, so no height is given here.`);
  } else if (nearestFinal && nearestFinal.dist <= AIRPORT_SCOPE_KM) {
    parts.push(`Nearest published approach: ${AIRPORT_NAME[nearestFinal.code] || nearestFinal.code} ${nearestFinal.rwy}, ${km(nearestFinal.dist)} to the ${compass(nearestFinal.q)}.`);
  }
  // Say which routes the data lacks, as the street report does, so an
  // undrawn route never reads as one that is not there (audit 2026-10-05 M-7).
  const gap = routeGap(ap.code, ap.method);
  if (gap) parts.push(gap);
  return parts.join(' ');
}

// ---- the search: a postcode (postcodes.io, then the live environment endpoint) or a place name ----
const form = byId('check');
const status = byId('status');
const answer = byId('answer');
const say = (s) => { if (status) status.textContent = s; };
// A SEARCH SENT BEFORE THE PAGE IS READY (2026-11-08). The box works from the first frame, but search() reads what load()
// fetches (the map's councils, the CSV's rows, the routes): sent before them, a postcode threw in cityOf() and said "Could
// not reach the data just now", which was not true, and a place name fell through to "not found". So until load() has
// drawn the map (`booted`), a search is held, the latest one only, and load() decides what runs once it can.
let booted = false;
// The same moment as a promise, for what waits on it below the map: true once the figures and the map are here, false if
// they never came.
let sayReady;
const mapReady = new Promise((r) => { sayReady = r; });
let early = null;
// If load() fails, nothing a search reads will ever arrive: a held search waited for ever on "Looking it up..." (audit
// M-2, 2026-11-09). It is said plainly instead, now and on every press after. Not a retry: load() binds the page's
// controls, so running it twice would bind them twice.
let bootFailed = false;
const NOT_LOADED = 'The map\'s data did not load, so nothing can be looked up. Reloading the page usually fixes it.';
form?.addEventListener('submit', (ev) => {
  ev.preventDefault();
  engaged('search');
  const text = byId('pc')?.value || '';
  if (booted) { search(text); return; }
  if (!text.trim()) return;
  if (bootFailed) { say(NOT_LOADED); return; }
  early = text;
  // The example will not come now (its frame gives way), and the live region says the search was heard.
  endLoading();
  say('Looking it up...');
});

// A search has up to four awaits (the Bay Area names, postcodes.io, a city's outlines,
// /v1/environment), and a slower earlier one used to finish last and overwrite the answer
// to a later one: TW9 3PZ held up, SW11 1AA typed after it, left TW9's title and figures
// over a pin on Battersea (audit 2026-10-09 I-3). Each search takes a number, and after
// every await it stops if a newer one has started - the full map's beginSearch() /
// isCurrentSearch(), and show()'s own showSeq, one level up.
let searchSeq = 0;
// THE EXAMPLE, COMPACT (front-page-v3 step 2): the answer stays whole in the page, shown as three tiles until the
// visitor asks for the rest. Each tile is written from the live answer; a figure it lacks is no tile, never a zero.
const examplePanel = () => answer?.closest('.panel');
const endLoading = () => document.querySelector('.panel')?.classList.remove('is-loading');
// Each tile's yardstick line (Bill's pick A, 2026-11-13) under its words: `over` marks a verdict past the guideline, and a
// tile with a short form carries both, the stylesheet showing the one its width suits (one is ever read, the other hidden).
function tileNode({ figure, words, yard = null, yardShort = null, over = false }) {
  const tile = document.createElement('span');
  tile.className = 'ans-tile';
  const b = document.createElement('b');
  b.textContent = figure;
  tile.append(b, words);
  if (yard) {
    const line = document.createElement('span');
    line.className = over ? 'ans-yard is-over' : 'ans-yard';
    if (yardShort) {
      const long = document.createElement('span');
      long.className = 'yd-l';
      long.textContent = yard;
      const short = document.createElement('span');
      short.className = 'yd-s';
      short.textContent = yardShort;
      line.append(long, short);
    } else {
      line.textContent = yard;
    }
    tile.append(line);
  }
  return tile;
}
function showExampleTiles(e) {
  const tiles = byId('ans-tiles');
  const show = byId('ans-show');
  const more = byId('ans-more');
  examplePanel()?.classList.add('is-example');
  if (tiles) {
    tiles.replaceChildren(...exampleFigures(e).map(tileNode), tileNode({ figure: '\u00a0', words: '\u00a0', yard: '\u00a0' }));
    tiles.lastElementChild.classList.add('is-waiting');
    tiles.hidden = false;
  }
  if (show) show.hidden = false;
  if (more) { more.textContent = 'Show the full example'; more.setAttribute('aria-expanded', 'false'); }
}
// The planes tile arrives with the planes block, after the rest, and only while the example is on screen.
function addPlanesTile(model) {
  const tiles = byId('ans-tiles');
  const lead = planesWalk(model)?.lead;
  if (!tiles || tiles.hidden || !examplePanel()?.classList.contains('is-example')) return;
  tiles.querySelector('.is-waiting')?.remove();
  if (lead) tiles.append(tileNode(lead));
}
function clearExampleTiles() {
  examplePanel()?.classList.remove('is-example', 'is-full');
  const tiles = byId('ans-tiles');
  const show = byId('ans-show');
  if (tiles) { tiles.hidden = true; tiles.replaceChildren(); }
  if (show) show.hidden = true;
}

// ---- OPTION C: the answer as the headline (review prototype, 2026-11-07; ROADMAP "answer first", option C) ----
// Once an answer is on show (the example on arriving, or the visitor's own search), the hero's h1 says that answer's lead
// finding, written from the answer by answerLead() (js/home-sections.mjs), never typed; with nothing true to lead with it
// keeps the question. The h1 holds both in one grid cell (home/index.html): the question stays in place, unseen, so the
// heading never shrinks, and the example's room is kept from the first frame and its lead fitted into it, so it never
// grows either (tests/front-page.mjs measures the shift). The lead shows only while its answer does: a card, the Find tab
// or a new search gives the heading back to the question. A visitor's own lead is said in #lead-said, politely; the
// example's is not, as the example says nothing in the live region.
const lead = { text: null, example: false, shown: '' };
let headlineEls = null;
function headline() {
  if (headlineEls?.h1.isConnected) return headlineEls;
  const h1 = document.querySelector('.panel h1');
  if (!h1) return null;
  // The front page writes the question in its span; a layout that does not (design/) has it wrapped here.
  let q = h1.querySelector(':scope > .h1-q');
  if (!q) {
    q = document.createElement('span');
    q.className = 'h1-q';
    q.append(...h1.childNodes);
    h1.append(q);
  }
  let a = h1.querySelector(':scope > .h1-a');
  if (!a) {
    a = document.createElement('span');
    a.className = 'h1-a';
    a.hidden = true;
    h1.append(a);
  }
  headlineEls = { h1, q, a };
  // A wider or narrower column, or the heading's font arriving, changes the room: the example's lead is fitted again.
  if ('ResizeObserver' in window) new ResizeObserver(() => fitLead()).observe(q);
  return headlineEls;
}
// Every lead, the example's and a visitor's alike (Bill, 2026-11-07: one size and treatment), fits the room the page keeps
// for it, or its arrival would move the page: the heading's kept height (its min-height) or the question's, whichever is
// taller. A long lead steps down in size until it fits, never below 0.7 of the heading's.
function fitLead() {
  const p = headlineEls;
  if (!p || p.a.hidden) return;
  p.a.style.fontSize = '';
  const room = Math.max(parseFloat(getComputedStyle(p.h1).minHeight) || 0, p.q.getBoundingClientRect().height);
  for (let size = 0.95; size >= 0.69 && p.a.getBoundingClientRect().height > room + 0.5; size -= 0.05) p.a.style.fontSize = `${size.toFixed(2)}em`;
}
function syncLead() {
  const p = headline();
  if (!p) return;
  const card = byId('borough');
  const finding = p.h1.closest('.panel')?.classList.contains('is-find');
  // A card's own headline (a Bay Area city's, 2026-11-26) while that card is open; otherwise the answer's, as before.
  const cardLead = card?.classList.contains('is-open') && !finding ? card.dataset.lead || '' : '';
  const on = Boolean(cardLead) || Boolean(lead.text && answer?.classList.contains('is-open') && !card?.classList.contains('is-open') && !finding);
  const text = cardLead || lead.text;
  const example = !cardLead && lead.example;
  const key = on ? `${example ? 'example' : 'own'}\n${text}` : '';
  if (key !== lead.shown) {
    lead.shown = key;
    p.h1.classList.toggle('has-lead', on);
    p.a.hidden = !on;
    p.a.replaceChildren();
    if (on && example) p.a.append(Object.assign(document.createElement('span'), { className: 'h1-ex', textContent: 'Example: ' }));
    if (on) p.a.append(text);
  }
  fitLead();
}
// While a lead is on its way the heading's room shows a skeleton line (home/index.html .h1-wait; Bill, 2026-11-07). Set when
// a postcode's lookup starts; ended by the lead landing (or proving to be none), or by the search ending without an answer.
function waitLead(on) {
  headline()?.h1.classList.toggle('is-waiting', on);
}
function writeLead(text, { example = false } = {}) {
  Object.assign(lead, { text: text || null, example });
  syncLead();
  // Only the answer on show ends the wait: a slower, earlier answer landing during a newer search leaves it waiting.
  if (answer?.classList.contains('is-open')) waitLead(false);
  const said = byId('lead-said');
  if (said && !example && lead.shown) said.textContent = `${lead.text}.`;
}
function clearLead() {
  lead.text = null;
  waitLead(false);
  syncLead();
  const said = byId('lead-said');
  if (said) said.textContent = '';
}
for (const fold of document.querySelectorAll('.ans-fold[data-fold]')) {
  fold.addEventListener('toggle', () => { if (fold.open) engaged(`fold-${fold.dataset.fold}`); });
}
byId('map-full')?.addEventListener('click', () => engaged('full-map'));
byId('ans-more')?.addEventListener('click', (ev) => {
  const open = examplePanel()?.classList.toggle('is-full') === true;
  ev.currentTarget.textContent = open ? 'Hide the full example' : 'Show the full example';
  ev.currentTarget.setAttribute('aria-expanded', String(open));
  engaged('example');
});
// ANSWER FIRST (Bill, 2026-10-23, option B of the mock-ups): a plain visit opens on one real answer, the
// postcode in #ans-example, labelled as an example, so the first screen shows what the page does before it
// asks for a postcode. It is search() itself, so it can never differ from what a visitor typing it would get,
// but it is not the visitor's: it leaves the address alone, says nothing in the live region, counts as no
// engagement (the counts sit on the controls), keeps the question if a lookup fails, and gives way to
// anything the visitor has already done.
// `keepFrame`: the loading frame stays until the caller ends it, as the example's does (a deep link's postcode, below).
async function search(raw, { example = false, keepFrame = false } = {}) {
  const text = raw.trim();
  if (!text) return;
  // The example gives way to anything the visitor has done, and must do so BEFORE it takes a number or clears a thing:
  // it once took the newest number and cleared the answer first, so a visitor's search on its way became stale, the
  // example stood down too, and the page showed neither (2026-11-08).
  if (example && acted) return;
  const seq = ++searchSeq;
  const stale = () => seq !== searchSeq || (example && acted);
  if (!example && !keepFrame) endLoading();
  const label = byId('ans-example');
  if (label) label.hidden = true;
  clearExampleTiles();
  answer?.classList.remove('is-open');
  // Option C: an earlier answer's lead never sits over a new search; until this one has its own, the question.
  clearLead();
  clearPin();
  hideWant();
  // A place name first: a borough, a Bay Area city or a city region.
  const row = rowFor(text);
  if (row) {
    say('');
    if (CITY_NAME[row.city] && row.city !== state.city) await show(row.city);
    if (stale()) return;
    selectBorough(row.borough, { scroll: true });
    return;
  }
  // No Bay Area city has a digit in its name, so a postcode or ZIP never waits
  // on the 257 KB Bay Area file (audit 2026-10-05 M-12).
  const place = state.usPlaces?.places.find((p) => p.kind !== 'cdp' && norm(p.name) === norm(text))
    || (/\d/.test(text) ? null : await bayAreaPlace(text));
  if (stale()) return;
  if (place) {
    say('');
    if (state.city !== 'bayarea') await show('bayarea');
    if (stale()) return;
    selectBorough(place.name, { scroll: true });
    return;
  }
  const cityKey = CITIES.find(([k, n]) => norm(n) === norm(text) || k === norm(text).replace(/\s/g, ''))?.[0];
  if (cityKey) {
    say(''); closeBorough(false);
    await show(cityKey);
    if (!stale()) setQuery({ city: cityKey });
    return;
  }
  // A region the coverage line lists but this map does not draw: the API scores Nottingham, Greater Norwich and
  // Cardiff, and "not found" answered the first two right under the line that names them (audit 2026-10-22 M-9).
  // Its council areas come from the open-data rows, and do open here; "Norwich" alone is a council area already.
  const region = state.rows.filter((r) => !isMapCity(r.city) && r.city_name && norm(r.city_name) === norm(text));
  if (region.length) {
    const areas = region.map((r) => r.borough).sort();
    const list = areas.length > 1 ? `${areas.slice(0, -1).join(', ')} or ${areas.at(-1)}` : areas[0];
    say(`${region[0].city_name} is scored by the Underflight API but not drawn on this map yet. Search one of its council areas (${list}) for its figures, or a postcode there.`);
    return;
  }

  const pc = text.toUpperCase().replace(/[^A-Z0-9 ]/g, '');
  if (/^\d{5}$/.test(pc)) { await searchZip(pc, stale); return; }
  if (!example) say('Looking it up...');
  closeBorough(false);
  // Option C: the heading's skeleton line shows until this answer's lead lands; if no answer comes, the wait ends here.
  waitLead(true);
  let rendered = false;
  try {
    // The example's lookup is exampleAnswer()'s, shared with the sections below the map (one request for all); a
    // visitor's own search makes its own.
    const ex = example ? await exampleAnswer() : null;
    const geo = example ? { result: ex?.geo ?? null } : await (await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(pc.replace(/\s+/g, ''))}`)).json();
    if (stale()) return;
    if (!geo.result) { if (!example) { say('That postcode was not found, and no place on the map has that name.'); wantCountry(); } return; }
    const { latitude: lat, longitude: lon, admin_district: district } = geo.result;
    // No map reference, no point to ask about (audit M-18): /api/'s own sentence, never the API's 400 for developers.
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) { if (!example) say(noPointSaid(geo.result.postcode || pc)); return; }
    const city = cityOf(district);
    // A postcode no city covers gets no pin: a pin on whichever city is on
    // screen is how the live site once told a Norwich reader about Stansted.
    if (city && city !== state.city) await show(city, { lat, lon }); else if (city) draw({ lat, lon });
    if (stale()) return;
    const res = example ? null : await fetch(`${ENV}?lat=${lat}&lon=${lon}`);
    const env = example ? ex.env : await res.json();
    if (stale()) return;
    // Only our Lambda's answers carry `error` (its 404, its 503 when its postcode lookup fails). API Gateway's own carry
    // `message`, and since 2026-11-07 a browser can read them (template.yaml GatewayResponses): a throttle or a gateway
    // failure is not a place with no figures, so it must never read as "No figures for that spot".
    const failed = res && !res.ok && !env.error;
    if (!env.environment) {
      if (!example) say(failed ? (res.status === 429 ? 'The data is busy just now. Try again in a moment.' : 'Could not reach the data just now. Try again in a moment.') : env.error || 'No figures for that spot.');
      return;
    }
    if (example) {
      render(geo.result.postcode, district, city, env.environment, lat, lon, env.provenance, { example: true });
      rendered = true;
      if (label) label.hidden = false;
      // The heading says it too: "Example: TW9 3PZ, Kew". render() wrote the bare postcode, and the visitor's own
      // search writes theirs over it, so the prefix can only ever sit on the example.
      const heading = byId('ans-title');
      if (heading) {
        const ex = document.createElement('span');
        ex.className = 'ex';
        ex.textContent = 'Example: ';
        heading.prepend(ex);
        if (label?.dataset.place) heading.append(`, ${label.dataset.place}`);
      }
      showExampleTiles(env.environment);
      return;
    }
    // A success is announced too: the status line is the page's live region,
    // and it went from "Looking it up..." to empty, so a screen-reader user
    // heard nothing when the figures arrived (audit 2026-10-05 M-14).
    say(city ? `Showing the figures for ${geo.result.postcode}.` : `${geo.result.postcode} is outside the cities on the map. Here are the figures we hold for it.`);
    render(geo.result.postcode, district, city, env.environment, lat, lon, env.provenance);
    rendered = true;
    setQuery({ city: city || state.city, postcode: geo.result.postcode });
  } catch {
    // A stale search's failure is not this one's: say nothing over the newer answer. Nor the example's own.
    if (!stale() && !example) say('Could not reach the data just now. Try again in a moment.');
  } finally {
    // No answer, so no lead is coming. A newer search owns the wait; an example given way to a visitor's other action
    // (a city, a tab) does not, so it ends here too.
    if (!rendered && seq === searchSeq) waitLead(false);
  }
}
// ---- a US ZIP: the Census's ZIP areas for the four Bay Area counties ----
// The table is derived by scripts/build_bayarea_zips.py. A ZIP outside it gets
// a sentence and nothing else: no pin, and the map stays where it is, because
// a point drawn on whichever city is on screen is how the live site once told
// a Norwich reader about Stansted.
// `stale` is the calling search()'s own test: a ZIP has two awaits of its own.
async function searchZip(code, stale) {
  closeBorough(false);
  if (!state.usZips) {
    try {
      state.usZips = (await d3.json('/data/us-bayarea-zips.json')).zips;
    } catch {
      if (!stale()) say('Could not load the ZIP list just now. Try again in a moment.');
      return;
    }
  }
  if (stale()) return;
  const found = state.usZips[code];
  if (!found) {
    say(`${code} is not a ZIP in the four Bay Area counties on the map (San Francisco, San Mateo, Santa Clara and Alameda). New York's ZIPs are on the full map.`);
    wantCountry('us');
    return;
  }
  const zip = { code, ...found };
  say('');
  const pin = { lat: zip.lat, lon: zip.lon };
  if (state.city !== 'bayarea') await show('bayarea', pin); else draw(pin);
  if (stale()) return;
  if (zip.cityMajority && selectBorough(zip.place, { scroll: true, zip })) return;
  // No city holds half of its residents (or they live in a community the map does not draw): the ZIP's own card.
  state.selected = null;
  byId('answer')?.classList.remove('is-open');
  openCard(zipCardHtml(zip));
  setQuery({ city: 'bayarea', postcode: code });
}
let bayAreaNames = null;
async function bayAreaPlace(text) {
  if (state.usPlaces) return null;
  // Only fetch the Bay Area file for a name that found no UK match, and once.
  try {
    bayAreaNames ??= d3.json(US.bayarea.places);
    const places = await bayAreaNames;
    return places.places.find((p) => p.kind !== 'cdp' && norm(p.name) === norm(text)) || null;
  } catch {
    bayAreaNames = null; // a failed fetch is retried on the next search
    return null;
  }
}

// postcodes.io's district name -> the map city holding it, or null. Exported
// so tests/preview-home.mjs can hold it to every real postcodes.io spelling.
export function cityOf(district) {
  for (const [key, boroughs] of Object.entries(state.extra)) {
    if (Object.keys(boroughs).some((b) => norm(b) === norm(district))) return isMapCity(key) ? key : null;
  }
  // The open-data CSV names a council area as postcodes.io does where
  // borough-extra.json shortens it: "Barking and Dagenham" is held there as
  // "Barking", so every IG11 postcode was told it was off the map (audit
  // 2026-10-05 I-1).
  const row = rowFor(district);
  return row && isMapCity(row.city) ? row.city : null;
}

// The nearest station under a postcode's answer (Bill, 2026-10-06: "show it first"): shown, not
// scored, from the list the full map's panel reads; nearestStation() says nothing beyond 3 km
// rather than claim there is no station. Fetched on the first answer, then kept.
let stationsLoad = null;
let stationSeq = 0;
const loadStations = () => (stationsLoad ??= d3.json('/data/stations.json').catch(() => null));

// Air measured nearby (ROADMAP "The plan for Breathe London", step 3): shown, never scored. The
// nearest Breathe London sensor and the nearest official (AURN) monitor within 5 km, each with its
// publisher's credit; London shows both (Bill, 2026-10-19). Fetched on the first answer, then kept.
let sensorsLoad = null;
let monitorsLoad = null;
let airSeq = 0;
const loadSensors = () => (sensorsLoad ??= d3.json('/data/breathe-london-sensors.json').catch(() => null));
const loadMonitors = () => (monitorsLoad ??= d3.json('/data/aurn-sites.json').catch(() => null));

// Planes overhead (2026-10-26): one file per postcode district (scripts/build_planes_overhead.py), fetched only
// when airports.json lists the district, so a postcode outside the covered councils costs no request and no 404.
// Each file is fetched once and kept; any failure hides the block, never a guess. A FAILED fetch is not kept
// (2026-10-27 review): one blip on a phone held null for the session and hid the block from every later search,
// so it is retried on the next search, as bayAreaPlace() does.
let planesInfoLoad = null;
const planesFiles = new Map();
let planesSeq = 0;
const loadPlanesInfo = () => (planesInfoLoad ??= d3.json('/data/planes/airports.json')
  .catch(() => { planesInfoLoad = null; return null; }));
// Which districts have a page, and the consultation pack (2026-11-02): the links under the block (planesLinks).
// Optional: a failed fetch is retried next search and costs only the links, never the block.
let planesIndexLoad = null;
const loadPlanesIndex = () => (planesIndexLoad ??= d3.json('/data/planes-districts-by-council.json')
  .catch(() => { planesIndexLoad = null; return null; }));
async function loadPlanes(postcode) {
  const info = await loadPlanesInfo();
  const district = districtOf(postcode);
  if (!info?.districts?.includes(district)) return [null, info];
  if (!planesFiles.has(district)) {
    planesFiles.set(district, d3.json(`/data/planes/${district}.json`)
      .catch(() => { planesFiles.delete(district); return null; }));
  }
  return [await planesFiles.get(district), info];
}

// ---- the example's figures, for the sections below the map (front-page-v3, 2026-11-03) ----
// "One street, taken apart" and the API's tile (js/home-sections.mjs) SHOW what a search gives with the
// example's own answer, never a figure typed into the page: these hand it the same lookups and files the answer
// above reads. exampleAnswer() is the example's /v1/environment request at its held point, made once and shared with
// search(), so they cost no second one; it resolves to { geo, env } or null (no figures, a failed fetch,
// a page naming another example), and a failure is retried on the next call, as the planes files are. A deep link never runs the
// example, so then the section asks for it itself when it comes near the screen.
let exampleLoad = null;
export function exampleAnswer() {
  // The point is held, so arriving asks postcodes.io nothing; it asks OUR API once, at that point (audit M-7, 2026-11-09:
  // the route's one shared bucket, 5 a second, can be emptied, and then the example is not shown). A page naming another
  // example has no point here.
  if (byId('ans-example')?.dataset.pc !== EXAMPLE.postcode) return Promise.resolve(null);
  exampleLoad ??= (async () => {
    const env = await (await fetch(`${ENV}?lat=${EXAMPLE.latitude}&lon=${EXAMPLE.longitude}`)).json();
    return env?.environment ? { geo: EXAMPLE, env } : null;
  })().catch(() => null).then((found) => {
    if (!found) exampleLoad = null;
    return found;
  });
  return exampleLoad;
}
/** [district file, airports.json] for a postcode, from the answer's own loaders (fetched once, kept). */
export const planesFilesFor = (postcode) => loadPlanes(postcode);
// The nearest airport by the one rule (planesNearest, audit 2026-11-19 I-2/M-7), from the routes this page holds.
export const planesNearestAt = (lat, lon) => planesNearest(state.proc, lat, lon);

/** A Nearby tile's big figure (Bill's pick A, 2026-11-10: the answer's lower half as tiles, like its top), TAKEN FROM THE
 *  FACT'S OWN WORDS, never worked out again: the distance to an airport or a station, an approach's height, an air
 *  reading's first concentration. null when the words hold none (the tile then shows its words alone). */
export function nearbyFigure(label, text) {
  const pick = (re) => { const m = re.exec(String(text ?? '')); return m ? m[1] : null; };
  if (label === 'Airport') return pick(/(\d+(?:\.\d+)? km)/);
  if (label === 'Station') return pick(/(\d+(?:\.\d+)? k?m) in a straight line/);
  if (label === 'Flight path' || label === 'Flight paths') { const h = pick(/about ([\d,]+ ft)/); return h ? `~${h}` : null; }
  if (label === 'Air sensor' || label === 'Air monitor') return pick(/(\d+(?:\.\d+)? µg\/m³)/);
  return null;
}
// One tile of the answer's Nearby list: what it is, then the fact, its words unchanged (the tests and a screen reader
// read them); the big figure is drawn by CSS from data-fig, so it is never read twice. A long fact spans the row.
const WIDE_FROM = 60;
function factRow(label, text) {
  const row = document.createElement('div');
  row.className = String(text).length > WIDE_FROM ? 'fact is-wide' : 'fact';
  const fig = nearbyFigure(label, text);
  if (fig) row.dataset.fig = fig;
  row.append(Object.assign(document.createElement('span'), { className: 'k', textContent: label }), Object.assign(document.createElement('span'), { textContent: text }));
  return row;
}
// routesText() speaks in sentences; the list wants what each is about. A sentence it does not recognise is kept whole.
function routeFacts(text) {
  // Split after each full stop, with no lookbehind: Safari before 16.4 refuses a whole module that holds one.
  return text.replace(/\.\s+/g, '.\n').split('\n').filter(Boolean).map((sentence) => {
    // Both of routesText()'s airport sentences: one whose routes are not drawn (Gatwick, Stansted, Luton) is "Nearest
    // airport", and fell through to a second "Flight paths" row with no Airport row (audit M-4, 2026-11-09). Its own
    // "Routes: ... not drawn here" sentence still says so, under Flight paths.
    const airport = /^Nearest airport(?: on the map)?: (.*?)\.?$/.exec(sentence);
    const approach = /^Nearest published approach: (.*?)\.?$/.exec(sentence);
    return airport ? factRow('Airport', airport[1]) : approach ? factRow('Flight path', approach[1]) : factRow('Flight paths', sentence);
  });
}

function render(postcode, district, city, e, lat, lon, prov = {}, { example = false } = {}) {
  const title = byId('ans-title'), where = byId('ans-where');
  // Option C: this answer's lead, written once its planes are known (they may lead it), so the heading changes once. Never
  // a throw into the planes block's chain: a fault here keeps the question and is said in the console.
  lead.text = null;
  const leadFrom = (model, steps = []) => {
    try { writeLead(answerLead(e, postcode, model, steps), { example }); } catch (err) { console.error('The headline keeps the question: its lead could not be written.', err); }
  };
  if (title) title.textContent = postcode;
  if (where) where.textContent = district + (city ? '' : ' (not yet on the map: figures only)');
  const bar = (v, who) => { const max = who * 2; return `<span class="bar"><i style="width:${Math.min(100, (v / max) * 100)}%"></i><b style="left:${(who / max) * 100}%" title="WHO guideline ${who}"></b></span>`; };
  const rows = [];
  // Aircraft: DEFRA's map (MODELLED: a strategic noise map is a model, never a measurement; it said "DEFRA,
  // measured" until 2026-11-03, against the API's own provenance), or the site's own estimate from the published
  // routes, or outside every city - never the "outside" estimate, which is a maximum taken from nothing nearby and
  // would read as a quiet verdict. tests/test_public_wording.py refuses "DEFRA, measured" on every page and module.
  if (e.aircraftNoiseLdenDb != null) {
    rows.push(`<div class="row"><span>Aircraft noise</span>${bar(e.aircraftNoiseLdenDb, e.aircraftNoiseWhoGuidelineDb)}<span class="val">${e.aircraftNoiseLdenDb} dB<small>WHO ${e.aircraftNoiseWhoGuidelineDb} &middot; DEFRA, modelled</small></span></div>`);
  } else if (e.aircraftQuietCoverage === 'outside') {
    rows.push('<div class="row"><span>Aircraft noise</span><span class="bar"></span><span class="val">not covered<small>outside the cities we map</small></span></div>');
  } else if (e.aircraftQuietEstimated != null) {
    // Among measurements a longer bar is worse, so the quiet score is turned
    // round (10 minus it) and named for the noise, as the extension prints it.
    const noise = 10 - e.aircraftQuietEstimated;
    rows.push(`<div class="row"><span>Aircraft noise</span><span class="bar"><i style="width:${noise * 10}%"></i></span><span class="val">${noise.toFixed(1)} / 10<small>estimate from the routes, not measured</small></span></div>`);
  } else {
    rows.push('<div class="row"><span>Aircraft noise</span><span class="bar"></span><span class="val">not measured</span></div>');
  }
  if (e.roadNoiseLdenDb != null) {
    rows.push(`<div class="row"><span>Road noise</span>${bar(e.roadNoiseLdenDb, e.roadNoiseWhoGuidelineDb)}<span class="val">${e.roadNoiseLdenDb} dB<small>WHO ${e.roadNoiseWhoGuidelineDb} &middot; DEFRA</small></span></div>`);
  } else if (e.roadNoiseBelowDb != null) {
    // DEFRA surveyed the ground and found it under its lowest mapped band: quiet, not missing.
    rows.push(`<div class="row"><span>Road noise</span><span class="bar"></span><span class="val">under ${e.roadNoiseBelowDb} dB<small>surveyed, below the lowest band</small></span></div>`);
  } else {
    rows.push('<div class="row"><span>Road noise</span><span class="bar"></span><span class="val"><small>not held here</small></span></div>');
  }
  for (const [label, v, who] of [['Nitrogen dioxide', e.no2AnnualMeanUgm3, e.no2WhoGuidelineUgm3], ['Fine particles', e.pm25AnnualMeanUgm3, e.pm25WhoGuidelineUgm3]]) {
    rows.push(v == null
      ? `<div class="row"><span>${label}</span><span class="bar"></span><span class="val">not measured</span></div>`
      : `<div class="row"><span>${label}</span>${bar(v, who)}<span class="val">${v} µg/m³<small>WHO ${who} &middot; DEFRA</small></span></div>`);
  }
  const rowsEl = byId('ans-rows');
  if (rowsEl) rowsEl.innerHTML = rows.join('');
  const planes = byId('ans-planes');
  if (planes) {
    planes.hidden = true;
    planes.replaceChildren();
    const notes = byId('ans-planes-notes');
    if (notes) {
      notes.hidden = true;
      notes.replaceChildren();
    }
    // As for the station and the air: a later search owns the block. Not tied to the map's cities: the files
    // cover every council the score covers (Nottingham's are under East Midlands' flights), and say who is in.
    const seq = ++planesSeq;
    // The nearest airport by planesNearest(), the one rule every surface names (audit 2026-11-19 I-2), so the block can
    // say when it is one we do not count (Bill's pick C, 2026-11-17); routesText()'s Nearby line reads the same scope.
    const nearest = planesNearest(state.proc, lat, lon);
    const hours = loadHours(postcode);
    // The layer's steps (option C's heading) never fail: without them it is [] and the planes do not lead.
    Promise.all([loadPlanes(postcode), loadPlanesIndex(), layerSteps()]).then(([[file, info], index, steps]) => {
      if (seq !== planesSeq) return;
      const model = planesModel(file, info, postcode, undefined, nearest);
      leadFrom(model, steps);
      if (!model) return;
      planes.append(...planesNodes(model, document, planesLinks(index, postcode, model)));
      planes.hidden = false;
      // The hour somebody is viewing at (Bill's yes, 2026-12-31): above the links, once its file is in. The day's figures
      // never wait for it: room is kept for it instead, or its arrival pushed down what was being read (layout shift 0.21
      // on a phone). With no file, or none for this postcode, nothing is added.
      const due = hoursDue(model);
      const block = document.createElement('div');
      block.className = 'planes-hours is-coming';
      block.style.setProperty('--due', String(due));
      if (due) planes.insertBefore(block, planes.querySelector('.planes-more'));
      hours.then(([hoursFile, hoursIndex]) => {
        const m = due && seq === planesSeq ? hoursModel(hoursFile, hoursIndex, model) : null;
        if (!m) return block.remove();
        block.classList.remove('is-coming');
        block.innerHTML = m.airports.map((a) => hoursHtml(a, m, { named: m.airports.length > 1 })).join('');
        bindHours(block, m, () => engaged('planes-hour'));
      });
      const notes = byId('ans-planes-notes');
      if (notes) {
        notes.replaceChildren(...planesNotes(model, document, steps));
        notes.hidden = false;
      }
      addPlanesTile(model);
    }).catch((err) => {
      // A file the model cannot read (a field missing after a part-deployed roll) hides the block, as a failed
      // fetch does, but is said in the console so the page tests still see it: hidden here, never silent there.
      // An earlier search's failure must not clear a later one's block.
      console.error('Planes overhead hidden: its files could not be read.', err);
      if (seq !== planesSeq) return;
      planes.hidden = true;
      planes.replaceChildren();
      // The block is hidden, so the heading may not lead with what it would have said.
      leadFrom(null);
    });
  } else {
    // After this answer opens, as the planes' lead would land.
    Promise.resolve().then(() => leadFrom(null));
  }

  const routes = byId('ans-routes');
  if (routes) routes.replaceChildren(...routeFacts(city && state.proc ? routesText(state.proc, lat, lon) : ''));
  const station = byId('ans-station');
  if (station) {
    station.hidden = true;
    station.replaceChildren();
    station.className = 'fact';
    delete station.dataset.fig;
    // A later search owns the line: an earlier one's list landing late must not write it.
    const seq = ++stationSeq;
    if (city) {
      loadStations().then((list) => {
        const near = list && seq === stationSeq ? nearestStation(list, lat, lon) : null;
        if (!near) return;
        const tile = factRow('Station', `${near.name}, ${stationDistance(near.km)} in a straight line`);
        station.replaceChildren(...tile.childNodes);
        station.className = tile.className;
        if (tile.dataset.fig) station.dataset.fig = tile.dataset.fig;
        station.hidden = false;
      });
    }
  }
  const air = byId('ans-air');
  const airNear = byId('ans-air-near');
  if (air) {
    air.hidden = true;
    air.replaceChildren();
    airNear?.replaceChildren();
    // As for the station: a later search owns the block.
    const seq = ++airSeq;
    if (city) {
      Promise.all([loadSensors(), loadMonitors()]).then(([sensors, monitors]) => {
        if (seq !== airSeq) return;
        const sensor = sensors ? nearestSensor(sensors, lat, lon) : null;
        const monitor = monitors ? nearestMonitor(monitors, lat, lon) : null;
        if (!sensor && !monitor) return;
        const para = (className, text) => Object.assign(document.createElement('p'), { className, textContent: text });
        const chart = airPanel(e, prov, sensor, monitor);
        if (chart) air.append(airFigure(chart));
        // Less text (Bill, 2026-11-11: "still text heavy"): the readings are the chart and the Nearby tiles above, so the
        // fold keeps what neither says: where each instrument stands (a sensor's kerb distance changes what it reads), and
        // the notes as points, from the one holder the report and the full map read as a paragraph (airNoteList).
        const chips = document.createElement('p');
        chips.className = 'fold-chips';
        if (sensor) chips.append(Object.assign(document.createElement('span'), { textContent: `${sensor.name} sensor: ${sensorSetting(sensor)}` }));
        if (monitor) chips.append(Object.assign(document.createElement('span'), { textContent: `${monitor.name} monitor: ${monitorSetting(monitor)}` }));
        air.append(chips);
        if (sensor) airNear?.append(factRow('Air sensor', sensorFact(sensor)));
        if (monitor) airNear?.append(factRow('Air monitor', monitorFact(monitor)));
        const keys = document.createElement('ul');
        keys.className = 'fold-keys air-note';
        for (const n of airNoteList(sensor, monitor)) {
          const li = document.createElement('li');
          const mark = Object.assign(document.createElement('b'), { textContent: n.mark });
          mark.setAttribute('aria-hidden', 'true');
          li.append(mark, Object.assign(document.createElement('span'), { textContent: n.text }));
          keys.append(li);
        }
        air.append(keys);
        const credit = para('air-credit fold-src', '');
        for (const c of [sensor?.credit, monitor?.credit].filter(Boolean)) {
          if (credit.childNodes.length) credit.append(' ');
          credit.append(Object.assign(document.createElement('a'), { href: c.href, textContent: c.text }));
        }
        air.append(credit);
        air.hidden = false;
      });
    }
  }
  // Where to have your say, for the airport whose route passes nearest, if its pages were verified (HAVE_YOUR_SAY), and a
  // way to report a figure that looks wrong: the street report carries both, from the same functions.
  const anchorFor = (l) => Object.assign(document.createElement('a'), { href: l.href, textContent: l.text });
  const sayEl = byId('ans-say');
  if (sayEl) {
    sayEl.hidden = true;
    sayEl.replaceChildren();
    const say = city && state.proc ? haveYourSay(routesNear(state.proc, plane(lat, lon), AIRPORT_SCOPE_KM)) : null;
    if (say) {
      const links = document.createElement('ul');
      links.className = 'say-links';
      for (const l of say.links) {
        const item = document.createElement('li');
        item.append(anchorFor(l));
        links.append(item);
      }
      const change = document.createElement('p');
      change.append("Flight paths change through the CAA's airspace change process: ", anchorFor(say.change), ' shows each proposal and the stage it has reached.');
      sayEl.append(links, change);
      sayEl.hidden = false;
    }
  }
  const wrong = byId('ans-wrong');
  if (wrong) {
    wrong.replaceChildren();
    wrong.hidden = !city;
    if (city) wrong.append(anchorFor({ href: correctionHref(postcode), text: 'Tell us' }), ': local knowledge is the best check on data like this.');
  }
  const area = byId('ans-area');
  if (area) {
    const row = city ? rowFor(district) : null;
    area.innerHTML = row
      // A small card (Bill's pick A, 2026-11-10): the council, its score and flood share as chips, then its two links.
      ? `<span class="area-k">Council area</span> <b>${esc(row.borough)}</b><span class="area-chips">${row.score !== '' ? `<span class="area-chip">Underflight score ${esc(row.score)} / 10</span> ` : ''}${row.flood_medium_or_high_pct !== '' ? `<span class="area-chip">${esc(row.flood_medium_or_high_pct)}% of postcodes at medium or high flood risk</span>` : ''}</span><span class="area-links"><button type="button" class="linkish" id="ans-open-area">Its figures</button> &middot; <a href="/how-it-works/">How it is worked out</a></span>`
      : '';
    area.querySelector('#ans-open-area')?.addEventListener('click', () => selectBorough(row.borough, { scroll: true, focus: true }));
  }
  if (!city) wantArea(district);
  const link = byId('ans-link');
  if (link) {
    link.href = city ? `${MAP_PATH}?city=${city}&postcode=${encodeURIComponent(postcode)}` : MAP_PATH;
    // "See the full picture on the map" for a postcode just called not on the
    // map contradicted itself (audit 2026-10-05 M-18): no map, no link.
    const more = link.closest('p');
    if (more) more.hidden = !city;
  }
  answer?.classList.add('is-open');
  panelState();
  // Two layout hooks: a panel that only exists once there is an answer (v2b),
  // and a map to bring into view when the answer lands on it (v3b).
  const opens = document.body.dataset.answerOpens;
  if (opens) document.querySelector(opens)?.classList.add('is-open');
  const scrollTo = document.body.dataset.scrollTo;
  if (scrollTo) document.querySelector(scrollTo)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// ---- "Find areas": which council areas fit what you need (Bill, 2026-10-14, after Path came up at LGM #6) ----
// CONDITIONS ON PUBLISHED FIGURES, NOT A REWEIGHTED SCORE. Ranking the 97 areas under the
// engine's eight personas was measured first and rejected: rank correlation with balanced was
// 0.87-0.99 for six of the seven, so the answers would have moved the numbers and left the
// list alone. A condition does move it (London's 33 areas to between 4 and 13).
// Each test is on the figure the council-area card prints, cut where the map's own band is cut
// (METHODOLOGY s7.1, scripts/build_borough_bands.py), so "avoid busy roads" means what the map's
// colours mean; tests/test_fit_conditions_mirror.py calls the bands builder either side of every
// cut. Nothing is stored, and the one count is THAT the tab was opened, never what was chosen.
//
// It lives IN the panel, as the second of two tabs, so the map beside it is the answer: the areas
// that fit are shaded as each choice is made (Bill, same day: the first version sat below the map
// and sent you back up with a button, "still feels clunky").
export const FIT_CUTS = { quietLowBand: 10, roadShare: 50, floodShare: 2, airRatio: 2.5, railShare: 50, progress8: 0 };
const signed = (v) => `${v > 0 ? '+' : ''}${v}`;
export const FIT_CONDITIONS = [
  // `label` is the chip, `short` names a figure an area may not publish, `miss` says how one falls
  // short, `says` gives the figure in words, and `means` is the line in "What the choices mean".
  // Aircraft noise is the lowest band AND no route on the map crossing the area (audit 2026-10-16 I-3: the band
  // alone offered Bexley, under London City's runway 27 final approach, to someone avoiding aircraft noise).
  { key: 'planes', group: 'avoid', label: 'aircraft noise', short: 'aircraft', miss: 'more aircraft noise', col: 'quiet', test: (v) => v >= FIT_CUTS.quietLowBand,
    routes: true,
    says: (v) => `quiet skies ${v.toFixed(1)} / 10`, means: 'Aircraft noise: in the map\'s lowest band, quiet skies 10 out of 10, and no flight route drawn on the map crosses the area. The band is estimated from the distance to the airport and its routes, scaled by the size of its DEFRA noise map: an estimate, not a measurement. Aircraft can still pass over higher up, or on paths air traffic control gives by radar, which are not published.' },
  { key: 'roads', group: 'avoid', label: 'busy roads', short: 'road noise', miss: 'more road noise', col: 'road_noise_above_who_pct', test: (v) => v < FIT_CUTS.roadShare,
    says: (v) => `${v}% of postcodes over 53 dB`, means: 'Busy roads: under half of postcodes over the WHO road-noise guideline, 53 dB (DEFRA).' },
  { key: 'flood', group: 'avoid', label: 'flood risk', short: 'flood', miss: 'more flood risk', col: 'flood_medium_or_high_pct', test: (v) => v < FIT_CUTS.floodShare,
    says: (v) => `${v}% of postcodes at risk`, means: 'Flood risk: under 2% of postcodes at medium or high risk from rivers or the sea (Environment Agency). Surface water is not included.' },
  { key: 'air', group: 'avoid', label: 'poor air', short: 'air quality', miss: 'poorer air', col: 'air_quality_who_ratio', test: (v) => v <= FIT_CUTS.airRatio,
    says: (v) => `${v}× the WHO guideline`, means: 'Poor air: no worse than 2.5 times the WHO guideline (DEFRA).' },
  { key: 'rail', group: 'want', label: 'a station', short: 'station', miss: 'fewer stations', col: 'rail_within_800m_pct', test: (v) => v >= FIT_CUTS.railShare,
    says: (v) => `${v}% of postcodes within 800 m of one`, means: 'A station: at least half of postcodes within 800 m of a rail, metro or tram stop (NaPTAN).' },
  { key: 'schools', group: 'want', label: 'good schools', short: 'schools', miss: 'schools not above average', col: 'progress8', test: (v) => v > FIT_CUTS.progress8,
    says: (v) => `Progress 8 ${signed(v)}`, means: 'Good schools: Progress 8 above 0, the England average (DfE).' },
];
export const FIT_BUDGETS = [200000, 250000, 300000, 400000, 500000, 600000, 750000, 1000000];
const FIT_SHOWN = 8;
const gbp = (v) => `£${Number(v).toLocaleString('en-GB')}`;
const gbpShort = (v) => (v >= 1e6 ? `£${(v / 1e6).toFixed(2).replace(/0$/, '')}m` : `£${Math.round(v / 1000)}k`);

// The council areas the tab searches: the open-data CSV's UK rows. New York's rows carry no
// ONS code, and its curated dollar figures are not comparable with these.
const fitRows = () => state.rows.filter((r) => r.ons_code);
const findActive = () => byId('tab-find')?.getAttribute('aria-selected') === 'true';

// One area against the chosen conditions: how it falls short, and which figures it does not
// publish. A blank figure is UNKNOWN, never a pass: "no figure" is not "meets it".
export function fitOf(row, chosen, budget) {
  const missed = [], unknown = [];
  if (budget) {
    if (row.avg_price_gbp === '') unknown.push('price');
    else if (Number(row.avg_price_gbp) > budget) missed.push('over the budget');
  }
  for (const c of chosen) {
    const v = row[c.col];
    if (v === '' || v == null) unknown.push(c.short);
    else if (!c.test(Number(v))) missed.push(`${c.miss} (${c.says(Number(v))})`);
    else if (c.routes) {
      // Routes the map draws across the area: a region this map does not draw has no count, which is unknown.
      const n = state.crossings?.[row.city]?.get(norm(row.borough));
      if (n == null) unknown.push('flight route');
      else if (n > 0) missed.push(n === 1 ? '1 flight route crosses it on the map' : `${n} flight routes cross it on the map`);
    }
  }
  return { missed, unknown };
}

// Highest Underflight score first, then cheapest: the order the list says it is in.
const byScore = (a, b) => (Number(b.score || -1) - Number(a.score || -1)) || (Number(a.avg_price_gbp) - Number(b.avg_price_gbp));

// A row: the name (the control, stretched over the row), its region when the list spans several,
// its average price and its Underflight score. A near miss says what it misses, with the figure.
function findRow(row, showRegion, missed = '') {
  return `<li class="find-row" data-city="${esc(row.city)}" data-name="${esc(norm(row.borough))}">`
    + `<span class="find-name"><button type="button" data-borough="${esc(row.borough)}">${esc(row.borough)}<span class="vh">: open its figures</span></button>`
    + `${showRegion ? `<span class="find-sub">${esc(row.city_name)}</span>` : ''}</span>`
    + `<span class="find-price"><span class="vh">average </span>${esc(gbpShort(Number(row.avg_price_gbp)))}</span>`
    + `<span class="find-score">${row.score === '' ? '<small>not scored</small>' : `${esc(row.score)}<span class="vh"> Underflight score</span>`}</span>`
    + (missed ? `<span class="find-miss">Misses: <em>${esc(missed)}</em></span>` : '')
    + '</li>';
}

/**
 * One search by this tab's own rule, for the picture in "Beyond one street": { chips, fits, total, city, paths } with each
 * council area's outline in a width x height box, or null where this page cannot answer it (the figures or the outlines did
 * not load). The picture can only show what the tab would: the same rows, conditions and test, nothing typed.
 */
export async function fitExample({ city, budget, want }, width, height) {
  if (!(await mapReady)) return null;
  const chosen = FIT_CONDITIONS.filter((c) => c.key === want);
  const rows = fitRows().filter((r) => r.city === city);
  if (!rows.length || !budget || !chosen.length) return null;
  const fits = new Set(rows.filter((r) => { const j = fitOf(r, chosen, budget); return !j.missed.length && !j.unknown.length; }).map((r) => norm(r.borough)));
  const outlines = state.city === city ? state.boroughs : await d3.json(`/data/${city}-boroughs.json`);
  const path = d3.geoPath(d3.geoMercator().fitExtent([[2, 2], [width - 2, height - 2]], outlines));
  const paths = outlines.features.map((f) => ({ d: (path(f) || '').replace(/(\.\d)\d+/g, '$1'), fits: fits.has(norm(featureName(f))) }));
  // Every area that fits is on the picture, or the count beside it would be of something else.
  if (paths.filter((x) => x.fits).length !== fits.size || paths.length !== rows.length) return null;
  return { chips: [`Under ${gbp(budget)}`, ...chosen.map((c) => `Near ${c.label}`)], fits: fits.size, total: rows.length, city: rows[0].city_name, paths };
}

let fitShowAll = false;
let fitNow = { fits: [], chosen: false }; // what the list shows, which the map shades
function updateFit() {
  const count = byId('fit-count'), list = byId('fit-list'), note = byId('fit-note');
  if (!count || !list || !note) return;
  const where = byId('fit-where')?.value || '';
  const budget = Number(byId('fit-budget')?.value || 0);
  const chosen = FIT_CONDITIONS.filter((c) => byId(`fit-${c.key}`)?.checked);
  const rows = fitRows().filter((r) => !where || r.city === where);
  if (!budget && !chosen.length) {
    fitNow = { fits: [], chosen: false };
    count.textContent = 'Choose a price or what to avoid, and the areas that fit are shaded on the map.';
    list.innerHTML = '';
    note.textContent = '';
    applyFitMap();
    return;
  }
  const judged = rows.map((r) => ({ r, ...fitOf(r, chosen, budget) }));
  // THE BUDGET IS A HARD LIMIT, like the region (Bill, 2026-10-14: "don't include anything over
  // budget"). An area over it is never offered, not even as a near miss: "the nearest" are the
  // areas you could afford that miss one of the other choices.
  const affordable = (r) => !budget || (r.avg_price_gbp !== '' && Number(r.avg_price_gbp) <= budget);
  const fits = judged.filter((j) => !j.missed.length && !j.unknown.length).map((j) => j.r).sort(byScore);
  const maybe = judged.filter((j) => !j.missed.length && j.unknown.length);
  const near = judged.filter((j) => j.missed.length === 1 && !j.unknown.length && affordable(j.r));
  fitNow = { fits, chosen: true };
  const scope = where ? ` in ${rows[0]?.city_name || where}` : ' we cover';
  const region = !where;

  let items = [];
  if (fits.length) {
    count.textContent = `${fits.length} of the ${rows.length} council areas${scope} ${fits.length === 1 ? 'fits' : 'fit'}.`;
    items = (fitShowAll ? fits : fits.slice(0, FIT_SHOWN)).map((r) => findRow(r, region));
    if (fits.length > FIT_SHOWN && !fitShowAll) items.push(`<li class="find-more"><button type="button" class="linkish" id="fit-more">Show all ${fits.length}</button></li>`);
  } else if (budget && !rows.some(affordable)) {
    // Nothing near either: the budget alone rules out every area here.
    count.textContent = `No council area${scope} averages under ${gbp(budget)}. Try a higher price or another region.`;
  } else {
    // Nothing meets all of it: the affordable areas one choice away, and which one, rather than a blank.
    const nearest = budget ? ` The nearest under ${gbp(budget)} miss one:` : ' The nearest miss one:';
    count.textContent = `None of the ${rows.length} council areas${scope} meets all of these.${near.length ? nearest : ''}`;
    items = near.sort((a, b) => byScore(a.r, b.r)).slice(0, FIT_SHOWN).map((j) => findRow(j.r, region, j.missed[0]));
  }
  // One heading for the columns, so each row's figures stay on one line. Hidden from assistive
  // tech, because each row says its own ("average £453k", "7.1 Underflight").
  const head = items.length ? '<li class="find-head" aria-hidden="true"><span>Council area</span><span>Average</span><span>Score</span></li>' : '';
  list.innerHTML = head + items.join('');

  const lines = [];
  if (maybe.length) {
    const names = maybe.slice(0, 4).map((j) => `${j.r.borough} (no ${j.unknown.join(' or ')} figure)`);
    lines.push(`${maybe.length} more might fit but ${maybe.length === 1 ? 'does' : 'do'} not publish every figure you asked about: ${names.join(', ')}${maybe.length > 4 ? ', and others' : ''}.`);
  }
  lines.push('Highest Underflight score first. These are council-area figures and streets differ, so check a postcode before a viewing.');
  // The map can be on a city this list does not hold: say so, and do not offer to "see them" there.
  const mapHolds = fitRows().some((r) => r.city === state.city);
  const undrawn = Boolean(where) && !isMapCity(where);
  if (state.city && !mapHolds) {
    lines.unshift(`The map is showing ${CITY_NAME[state.city] || 'a city'}, which this list does not cover: choose a UK region on the map to see these areas shaded.`);
  } else if (undrawn) {
    // Cardiff, Nottingham and Greater Norwich are scored by the API but not drawn on this map (audit 2026-10-16 M-12).
    lines.unshift(`This map does not draw ${rows[0]?.city_name || 'this region'}'s council areas, so nothing is shaded: open an area from the list for its figures.`);
  }
  const jump = byId('fit-mapjump')?.closest('p');
  if (jump) jump.hidden = (Boolean(state.city) && !mapHolds) || undrawn;
  note.textContent = lines.join(' ');
  applyFitMap();
  announceFit(count.textContent);
}
// The count is announced once a choice settles (audit 2026-10-16 M-15): arrowing through the price
// list changes it at every step, and a live count read each one out.
let fitAnnounceTimer = 0;
function announceFit(text) {
  clearTimeout(fitAnnounceTimer);
  fitAnnounceTimer = setTimeout(() => { const el = byId('fit-announce'); if (el) el.textContent = text; }, 800);
}

// ---- the map is the answer: areas that fit are shaded while the tab is open ----
// Only the city on screen can be shaded; with "anywhere we cover" the list spans every region and
// the map shades the part of it that is in view. The legend's "Fits your choices" switch turns the
// shading off, to read the noise picture beneath; it shows only while there is something to shade.
function applyFitMap() {
  const names = new Set(fitNow.fits.filter((r) => r.city === state.city).map((r) => norm(r.borough)));
  const has = findActive() && fitNow.chosen && names.size > 0;
  const on = has && state.layers.fit;
  const fits = (d) => on && names.has(norm(featureName(d)));
  svg.classed('has-fit', on);
  const shown = on && state.drawPath ? (state.boroughs?.features || []).filter(fits) : [];
  for (const cls of ['halo', 'edge']) {
    svg.select('.fit-outlines').selectAll(`path.${cls}`).data(shown, featureName).join('path')
      .attr('class', cls).attr('d', state.drawPath).attr('fill-rule', 'evenodd');
  }
  svg.selectAll('.boro').classed('is-fit', fits)
    .attr('aria-label', (d) => `${featureName(d)}${fits(d) ? ', fits your choices' : ''}: open its figures`);
  const toggle = byId('toggle-fit');
  if (toggle) {
    toggle.hidden = !has;
    toggle.setAttribute('aria-pressed', String(on));
  }
}
// A row under the pointer or the keyboard outlines its area on the map, when that area is in view.
function markHot(li) {
  svg.selectAll('.boro').classed('is-hot', (d) => Boolean(li) && li.dataset.city === state.city && norm(featureName(d)) === li.dataset.name);
}

// An area chosen from the list opens its card in the panel, over the list; closing it comes back.
async function openFitArea(name) {
  const row = fitRows().find((r) => r.borough === name);
  if (!row) return;
  const seq = ++searchSeq; // newer than any search still in flight, which then stops
  if (CITY_NAME[row.city] && row.city !== state.city) await show(row.city);
  // Stop if anything newer started, or if the map did not end on this row's city (a city
  // chip clicked while its outlines loaded): the card would open over another city's map.
  if (seq !== searchSeq || (CITY_NAME[row.city] && state.city !== row.city)) return;
  markHot(null);
  selectBorough(row.borough, { scroll: window.matchMedia(STACKED).matches, quiet: true });
  byId('borough')?.querySelector('h2')?.focus({ preventScroll: true });
}

// ---- the two tabs: "Check a postcode" and "Find areas" (WAI-ARIA tabs, automatic activation) ----
let findOpened = false;
// `counted` is false only for /#find at boot: a link that opens the tab is not a person's action (as a deep-linked search is not).
// `keepCard` is true only then too: a shared link to an area opened from the list
// (?city=...&borough=...#find) must come back with that area's card open, not closed.
function setTab(name, { focus = false, counted = true, keepCard = false } = {}) {
  const panel = byId('panel-find')?.closest('.panel');
  for (const tab of document.querySelectorAll('.tabs [role="tab"]')) {
    const on = tab.id === `tab-${name}`;
    tab.setAttribute('aria-selected', String(on));
    tab.tabIndex = on ? 0 : -1;
    const tabpanel = byId(tab.getAttribute('aria-controls'));
    if (tabpanel) tabpanel.hidden = !on;
    if (on && focus) tab.focus({ preventScroll: true });
  }
  const card = byId('borough'), home = byId(`panel-${name}`);
  if (card && home && card.parentElement !== home) home.appendChild(card);
  panel?.classList.toggle('is-find', name === 'find');
  // Option C: on Find areas the heading is the question; back on the check tab, the answer's lead returns with the answer.
  syncLead();
  // The address says which tab is open, so a reload or a shared link comes back to it.
  history.replaceState(null, '', location.pathname + location.search + (name === 'find' ? '#find' : ''));
  if (name === 'find') {
    if (counted) engaged('fit');
    if (!keepCard) closeBorough(false);
    // The first time, the list starts where the map is (when the map is on a region the list
    // knows); after that, whatever the reader chose, "Anywhere" included, is kept.
    const where = byId('fit-where');
    // The address's region first (a reload of ?city=norwich#find), else the map's.
    const asked = new URLSearchParams(location.search).get('city');
    const start = [asked, state.city].find((k) => k && where && [...where.options].some((o) => o.value === k));
    if (!findOpened && start) where.value = start;
    findOpened = true;
    updateFit();
  } else {
    markHot(null);
    applyFitMap();
  }
}
// A city chosen on the map while the tab is open becomes the list's region too, so the two agree.
// A city the list does not hold (New York, the Bay Area: the open-data CSV is UK council areas)
// keeps the list as chosen, and updateFit() says the map is elsewhere rather than leaving a
// London list silently beside a New York map (review 2026-10-15).
function syncFindWhere(key) {
  const where = byId('fit-where');
  // A later chip that replaced this one owns the map, and the list follows that one.
  if (!findActive() || !where || state.city !== key || where.value === key) return;
  if ([...where.options].some((o) => o.value === key)) {
    where.value = key;
    fitShowAll = false;
  }
  updateFit();
}

function bindFit() {
  const tablist = document.querySelector('.tabs[role="tablist"]'), form = byId('fit-form');
  const rows = fitRows();
  // Without the CSV there is nothing to search: the tabs stay hidden and the panel is the postcode check alone.
  if (!tablist || !form || !rows.length) return;
  const regions = [...new Map(rows.map((r) => [r.city, r.city_name])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  byId('fit-where').innerHTML = '<option value="">Anywhere we cover</option>'
    + regions.map(([k, n]) => `<option value="${esc(k)}">${esc(n)}</option>`).join('');
  byId('fit-budget').innerHTML = '<option value="">Any price</option>' + FIT_BUDGETS.map((b) => `<option value="${b}">Under ${gbp(b)}</option>`).join('');
  for (const group of ['avoid', 'want']) {
    const box = byId(`fit-${group}`);
    if (box) box.innerHTML = FIT_CONDITIONS.filter((c) => c.group === group).map((c) => `<label class="fit-pill"><input type="checkbox" id="fit-${c.key}" />${esc(c.label)}</label>`).join('');
  }
  const means = byId('fit-means');
  if (means) {
    means.innerHTML = FIT_CONDITIONS.map((c) => `<li>${esc(c.means)}</li>`).join('')
      + `<li>${esc(`Price: each council area's average, HM Land Registry, ${rows[0]?.price_vintage || 'latest month'}. Every area has homes above and below its average.`)}</li>`;
  }
  form.addEventListener('change', (ev) => {
    fitShowAll = false;
    updateFit();
    // A region the map draws is shown there: the list and the map always describe the same place.
    if (ev.target.id === 'fit-where' && isMapCity(ev.target.value) && ev.target.value !== state.city) {
      const key = ev.target.value;
      // Only if the map ended there: a later choice that replaced this one owns the address.
      show(key).then(() => { if (state.city === key) setQuery({ city: key }); });
    }
  });
  // Describe what you want (2026-11-02): the words are read in the browser (js/find-words.mjs) into the controls
  // above; nothing typed is sent, stored or counted. The controls stay the truth: a region or a price is set only when
  // said, the choices are replaced only when some were read, and the reading is shown back with anything not
  // understood, so the visitor corrects it on the chips. The change goes through the controls' own path, so the list,
  // the map and the address follow as if a person had set them.
  byId('fit-words-form')?.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const where = byId('fit-where'), budgetSel = byId('fit-budget'), read = byId('fit-read');
    if (!where || !budgetSel || !read) return;
    const r = readWords(byId('fit-words')?.value || '', {
      regions: [...where.options].filter((o) => o.value).map((o) => [o.value, o.textContent]),
      budgets: FIT_BUDGETS,
      keys: FIT_CONDITIONS.map((c) => c.key),
    });
    const any = Boolean(r.where || r.budget || r.keys.length);
    if (r.where) where.value = r.where;
    if (r.budget) budgetSel.value = String(r.budget);
    if (r.keys.length) {
      for (const c of FIT_CONDITIONS) {
        const box = byId(`fit-${c.key}`);
        if (box) box.checked = r.keys.includes(c.key);
      }
    }
    if (any) (r.where ? where : budgetSel).dispatchEvent(new Event('change', { bubbles: true }));
    const chosen = FIT_CONDITIONS.filter((c) => r.keys.includes(c.key));
    const avoid = chosen.filter((c) => c.group === 'avoid').map((c) => c.label);
    const want = chosen.filter((c) => c.group === 'want').map((c) => c.label);
    const parts = [...r.said, ...(avoid.length ? [`avoid ${avoid.join(', ')}`] : []), ...(want.length ? [`want ${want.join(', ')}`] : [])];
    read.hidden = false;
    // A price under the lowest step sets nothing but is still said back ("under £150k" is a real budget in the North):
    // silence there would read as the words not being understood.
    const saidAlone = r.said.length ? `${r.said.join(' · ').replace(/^./, (ch) => ch.toUpperCase())}. ` : '';
    read.textContent = (any ? `Read as: ${parts.join(' · ')}.` : `${saidAlone}Nothing to set from that.`)
      + (r.unread.length ? ` Not understood: ${r.unread.join(', ')}.` : '')
      + (any ? '' : ' Try words such as quiet, near a station, clean air, good schools, under £500k, or a region.');
  });
  const list = byId('fit-list');
  list?.addEventListener('click', (ev) => {
    if (ev.target.closest('#fit-more')) {
      fitShowAll = true;
      updateFit();
      // The button that was pressed is gone: focus goes to the first area it revealed.
      list.querySelectorAll('button[data-borough]')[FIT_SHOWN]?.focus();
      return;
    }
    const b = ev.target.closest('button[data-borough]');
    if (b) openFitArea(b.dataset.borough);
  });
  list?.addEventListener('pointerover', (ev) => markHot(ev.target.closest('.find-row')));
  list?.addEventListener('pointerleave', () => markHot(null));
  list?.addEventListener('focusin', (ev) => markHot(ev.target.closest('.find-row')));
  list?.addEventListener('focusout', () => markHot(null));
  byId('fit-mapjump')?.addEventListener('click', () => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.querySelector('.mapwrap')?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
  });
  byId('toggle-fit')?.addEventListener('click', () => { state.layers.fit = !state.layers.fit; applyFitMap(); });
  // "Skip to the search" lands on the search the reader can see: on the Find tab #pc is hidden, so
  // the link went to <body> and replaced #find in the address (audit 2026-10-16 M-13).
  document.querySelector('a.skip')?.addEventListener('click', (ev) => {
    if (!findActive()) return;
    ev.preventDefault();
    byId('fit-where')?.focus();
  });
  // The tabs: a click or Enter selects; the arrow keys, Home and End move between them and select.
  const tabs = [...tablist.querySelectorAll('[role="tab"]')];
  for (const tab of tabs) tab.addEventListener('click', () => setTab(tab.id.replace('tab-', '')));
  tablist.addEventListener('keydown', (ev) => {
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[ev.key];
    if (to === undefined) return;
    ev.preventDefault();
    setTab(tabs[(to + tabs.length) % tabs.length].id.replace('tab-', ''), { focus: true });
  });
  // A link to the tab (the "Find an area that fits" card below the map) opens it and brings the panel into view.
  for (const a of document.querySelectorAll('a[href="#find"]')) {
    a.addEventListener('click', (ev) => {
      ev.preventDefault();
      setTab('find', { focus: true });
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      hero?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    });
  }
  tablist.hidden = false;
}

load().catch((e) => {
  bootFailed = true;
  sayReady(false);
  // A search held while it loaded is answered now, and the example's frame gives way: nothing is coming to fill it.
  const held = early !== null;
  early = null;
  endLoading();
  say(held ? NOT_LOADED : `The map could not load: ${e.message}`);
});
