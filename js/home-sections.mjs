/**
 * The front page's sections below the map (front-page-v3 step 1, 2026-11-03; rebuilt 2026-12-10).
 *
 * WHY THIS EXISTS. "One street, taken apart" shows the example postcode as a model whose layers lift off, each layer's
 * figure a button that opens what it means; "Beyond one street" shows three things a visitor can do next, each with the
 * real thing in it. Bill's picks of Stitch's layouts (claude.ai/artifact/TzJ5JaHmsAm5HwMCgoWwiN): they replaced a walkthrough
 * in five tabs and a developers band, whose request, languages and replay live on /api/ (js/dev-demo.mjs). The page's policy
 * allows no inline script (script-src 'self'), so the behaviour lives here.
 *
 * NO FIGURE IS TYPED. The layers' figures and the API's answer come from the example answer the map above already fetches
 * (home-engine.mjs exampleAnswer(): TW9 3PZ, one shared lookup), the planes only through js/planes.mjs from data/planes/
 * (tests/test_public_wording.py's FREQUENCY rule), and the areas that fit from Find areas' own rule (fitExample()). A layer
 * whose figure never comes keeps its name and is no button; a picture that cannot be drawn gives its room back.
 *
 * Without scripts the page still reads: the still picture, its layers named, and every link. The picture waits for this
 * module (showApart()), so a browser that runs scripts but loses this file names the layers with no picture.
 * The pure parts are exported and held without a browser by tests/home-sections.mjs.
 */

import { planesModel, planesWalk } from './planes.mjs';
import { AIR_WHO_2021, airChart, stationDistance, whoSide } from './street_report.mjs';
import { devAnswer, el, finite, still } from './dev-demo.mjs';

// ---- pure: what each figure says, from the example's /v1/environment answer ----

const pct = (v, max) => Math.max(0, Math.min(100, (v / max) * 100));

/**
 * The noise: { rows: [{ label, figure, sub, width, mark }] } from the answer's environment, or null with nothing to show. A DEFRA reading is drawn against its WHO guideline at the middle of a scale twice the
 * guideline, as the answer above draws it; the routes' estimate is a score turned round and said to be one.
 */
export function noiseRows(e) {
  if (!e) return null;
  const rows = [];
  if (finite(e.aircraftNoiseLdenDb) && finite(e.aircraftNoiseWhoGuidelineDb)) {
    const who = e.aircraftNoiseWhoGuidelineDb;
    rows.push({ label: 'Aircraft', figure: `${e.aircraftNoiseLdenDb} dB`, sub: '', width: pct(e.aircraftNoiseLdenDb, who * 2), mark: 50 });
  } else if (e.aircraftQuietCoverage !== 'outside' && finite(e.aircraftQuietEstimated)) {
    const noise = 10 - e.aircraftQuietEstimated;
    rows.push({ label: 'Aircraft', figure: `${noise.toFixed(1)} / 10`, sub: 'estimate from the routes, not measured', width: pct(noise, 10), mark: null });
  }
  if (finite(e.roadNoiseLdenDb) && finite(e.roadNoiseWhoGuidelineDb)) {
    const who = e.roadNoiseWhoGuidelineDb;
    rows.push({ label: 'Road', figure: `${e.roadNoiseLdenDb} dB`, sub: '', width: pct(e.roadNoiseLdenDb, who * 2), mark: 50 });
  } else if (finite(e.roadNoiseBelowDb)) {
    rows.push({ label: 'Road', figure: `under ${e.roadNoiseBelowDb} dB`, sub: 'surveyed, below the lowest band', width: 0, mark: null });
  }
  return rows.length ? { rows } : null;
}

/**
 * The hero's example, compact: { figure, words } tiles for aircraft noise and nitrogen dioxide, from the same answer the
 * full example shows. The aircraft figure is noiseRows()'s, so an estimate from the routes says it is one. A figure the
 * answer lacks is no tile, never a zero. The planes tile joins from planesWalk(), when its files arrive.
 *
 * Each tile's YARDSTICK (Bill's pick A, 2026-11-13; claude.ai/artifact/TkXfH8Uu4e7JLp5dtoJWt1), on the street report's
 * card rule (glanceCards, through whoSide): DEFRA's own aircraft figure against the answer's WHO guideline, never an
 * estimate's; the air figure with its guideline as context and no verdict, since the WHO 2021 levels sit under the model
 * almost everywhere (js/answer-lead.mjs). `over` marks the one tile whose line is a verdict past its guideline.
 */
export function exampleFigures(e) {
  const tiles = [];
  const aircraft = noiseRows(e)?.rows.find((r) => r.label === 'Aircraft');
  if (aircraft) {
    const defra = !aircraft.sub && finite(e.aircraftNoiseLdenDb) && finite(e.aircraftNoiseWhoGuidelineDb);
    const side = defra ? whoSide(e.aircraftNoiseLdenDb, e.aircraftNoiseWhoGuidelineDb) : null;
    tiles.push({
      figure: aircraft.figure,
      words: aircraft.sub ? `aircraft noise, ${aircraft.sub}` : 'aircraft noise',
      yard: side ? `${side.charAt(0).toUpperCase()}${side.slice(1)} the WHO guideline of ${e.aircraftNoiseWhoGuidelineDb}` : null,
      yardShort: side ? `${side.charAt(0).toUpperCase()}${side.slice(1)} WHO's ${e.aircraftNoiseWhoGuidelineDb} dB` : null,
      over: side === 'over',
    });
  }
  if (finite(e?.no2AnnualMeanUgm3)) {
    const who = finite(e.no2WhoGuidelineUgm3) ? e.no2WhoGuidelineUgm3 : AIR_WHO_2021.no2;
    tiles.push({ figure: `${e.no2AnnualMeanUgm3} µg/m³`, words: 'NO₂ in the air', yard: `WHO guideline: ${who}`, over: false });
  }
  return tiles;
}

// answerLead() lives in js/answer-lead.mjs (2026-11-08), shared with the full map's answer card.
export { answerLead } from './answer-lead.mjs';

/**
 * The air chart of the answer's fold: { svg, credits: [{ text, href }] } for nitrogen dioxide, or null with nothing measured or modelled. DEFRA's
 * model joins only when the answer's provenance calls it modelled on a grid (as the full map's panel reads it: never
 * called measured), beside the nearest Breathe London sensor and DEFRA monitor; one scale, the WHO guideline through it.
 */
export function airPanel(e, provenance, sensor, monitor) {
  const meta = provenance?.['environment.no2AnnualMeanUgm3'];
  const res = /^([0-9.]{1,8}) ?km grid$/.exec(String(meta?.resolution || ''));
  const model = e && meta?.method === 'modelled' && finite(e.no2AnnualMeanUgm3)
    ? { kind: 'model', label: "DEFRA's model", sub: [res ? `this ${res[1]} km square` : 'this grid square', /^\d{4}$/.test(String(meta.period)) ? String(meta.period) : ''].filter(Boolean).join(' · '), v: e.no2AnnualMeanUgm3 }
    : null;
  const reading = (r) => (r?.no2 && finite(r.no2.mean) ? r.no2.mean : null);
  const rows = [
    model,
    sensor && { kind: 'sensor', label: sensor.name, sub: `sensor · ${stationDistance(sensor.km)}`, v: reading(sensor) },
    monitor && { kind: 'monitor', label: monitor.name, sub: `monitor · ${stationDistance(monitor.km)}`, v: reading(monitor) },
  ].filter(Boolean);
  if (!rows.some((r) => finite(r.v))) return null;
  const who = finite(e?.no2WhoGuidelineUgm3) ? e.no2WhoGuidelineUgm3 : AIR_WHO_2021.no2;
  return { svg: airChart('no2', rows, who), credits: [sensor?.credit, monitor?.credit].filter((c) => c?.text && c?.href) };
}

/**
 * The layers of "One street, taken apart": { aircraft, road, air, planes }, each { figure, words } for its button and, for
 * what it opens, { bar: { width, mark } } and { say }, or { days, say, how } for the planes; null where the answer has no
 * figure (the layer is then named alone, never a zero). The figures are the ones the answer shows: exampleFigures() for
 * aircraft noise and the air, noiseRows() for the road, planesWalk() for the planes. A noise bar has its WHO guideline in
 * the middle, as the answer draws it; the air's is at a quarter, the scale of the air chart (4 times the guideline), and
 * takes no verdict (exampleFigures()). An estimate from the routes is no figure here: the layer drawn is DEFRA's map.
 */
export function apartLabels(e, walk = null) {
  const tiles = exampleFigures(e);
  const noise = Object.fromEntries((noiseRows(e)?.rows || []).map((r) => [r.label, r]));
  const side = (db, who) => { const s = whoSide(db, who); return s ? `${s.charAt(0).toUpperCase()}${s.slice(1)} the WHO guideline of ${who}, the black line.` : null; };
  const bar = (r) => (r.mark === null ? null : { width: r.width, mark: r.mark });
  const aircraft = tiles.find((t) => t.words === 'aircraft noise');
  const air = tiles.find((t) => t.words.startsWith('NO₂'));
  const road = noise.Road;
  const way = /flying (west|east)$/.exec(walk?.lead?.words || '')?.[1];
  const who = finite(e?.no2WhoGuidelineUgm3) ? e.no2WhoGuidelineUgm3 : AIR_WHO_2021.no2;
  return {
    aircraft: aircraft ? { figure: aircraft.figure, words: aircraft.words, bar: bar(noise.Aircraft), say: side(e.aircraftNoiseLdenDb, e.aircraftNoiseWhoGuidelineDb) } : null,
    road: road ? { figure: road.figure, words: 'road noise', bar: bar(road), say: road.mark === null ? 'DEFRA surveyed this street and mapped no road noise this loud.' : side(e.roadNoiseLdenDb, e.roadNoiseWhoGuidelineDb) } : null,
    air: air ? { figure: air.figure, words: air.words, bar: { width: pct(e.no2AnnualMeanUgm3, who * 4), mark: 25 }, say: `The black line is the WHO guideline of ${who}.` } : null,
    planes: way ? { figure: `${walk.lead.figure} planes`, words: `a day, flying ${way}`, days: walk.rows, say: walk.foot, how: walk.how } : null,
  };
}

// ---- the page ----

// A control used, by name only. The engine holds the count, once per page view; a page that lost it simply counts nothing.
// `acts: false`: these sit below the map and say nothing about its answer, so a press before the example has landed must
// not stand it down and leave the top of the page empty (code review, 2026-12-10; the news strip's rule).
const countWay = (way) => { import('./home-engine.mjs').then((engine) => engine.engaged(way, { acts: false })).catch(() => {}); };

// The full map's planes layer colours (scripts/build_planes_layer.py writes its steps into the layer's index.json).
// Optional: without them the bars are drawn in one neutral colour, never a guess at the layer's, and the hero's heading
// never leads with the planes (option C: answerLead). Exported for the engine, which reads them for that heading.
let stepsLoad = null;
export const layerSteps = () => (stepsLoad ??= fetch('/data/planes-layer/index.json')
  .then((r) => (r.ok ? r.json() : null)).then((d) => (Array.isArray(d?.steps) ? d.steps : []))
  .catch(() => { stepsLoad = null; return []; }));

/** The air chart as a figure, for the fold under a visitor's own answer. */
export function airFigure(a) {
  const fig = el('figure', 'walk-air');
  fig.append(el('figcaption', null, 'Nitrogen dioxide, µg/m³'));
  // airChart() returns SVG text with every name escaped (js/street_report.mjs), as the full map's panel sets it; parsed
  // by the HTML parser (a template), which gives an <svg> without xmlns its SVG namespace.
  const t = document.createElement('template');
  t.innerHTML = a.svg;
  const svg = t.content.querySelector('svg');
  if (svg) fig.append(svg);
  return fig;
}

// ONE FIGURE OPEN AT A TIME, on its own layer (Bill's pick, 2026-12-10: "the merged section"). A press opens what it means
// and closes the one before; pressing the open one closes it.
function openApart(name) {
  for (const li of document.querySelectorAll('#apart [data-apart]')) {
    const on = li.dataset.apart === name;
    li.classList.toggle('is-open', on);
    li.querySelector('button.ap-key')?.setAttribute('aria-expanded', String(on));
  }
}

function barNode({ width, left = 0, mark = null, colour = null, range = false }) {
  const bar = el('span', 'ap-bar');
  bar.setAttribute('aria-hidden', 'true');
  const fill = el('i', range ? 'range' : null);
  fill.style.left = `${left.toFixed(1)}%`;
  fill.style.width = `${width.toFixed(1)}%`;
  if (colour) fill.style.background = colour;
  bar.append(fill);
  if (mark !== null) {
    const line = el('b');
    line.style.left = `${mark}%`;
    bar.append(line);
  }
  return bar;
}

/** A layer's name becomes its figure, and a button: never a button with nothing to open. */
function writeApart(name, l) {
  const li = document.querySelector(`#apart [data-apart="${name}"]`);
  if (!li || !l?.say) return;
  const key = el('button', 'ap-key');
  key.type = 'button';
  key.setAttribute('aria-expanded', 'false');
  key.setAttribute('aria-controls', `apart-${name}`);
  key.append(el('b', null, l.figure), ' ', el('span', null, l.words));
  key.addEventListener('click', () => {
    const opening = key.getAttribute('aria-expanded') !== 'true';
    openApart(opening ? name : null);
    if (opening) countWay(`apart-${name}`);
  });
  const more = el('div', 'ap-more');
  more.id = `apart-${name}`;
  // Under the picture on a phone, the figure is said again beside its bar; the button has said it to a screen reader.
  const what = el('p', 'ap-what');
  what.setAttribute('aria-hidden', 'true');
  what.append(el('b', null, l.figure), ` ${l.words}`);
  more.append(what);
  if (l.bar) more.append(barNode(l.bar));
  if (l.days) {
    const days = el('ul', 'ap-days');
    days.setAttribute('role', 'list');
    for (const d of l.days) {
      const row = el('li');
      const at = d.bar || [0, 0];
      row.append(el('span', null, d.label), el('small', null, d.share), barNode({ left: at[0] * 100, width: (at[1] - at[0]) * 100, colour: d.colour, range: d.range }), el('strong', null, d.figure));
      days.append(row);
    }
    more.append(days);
  }
  const say = el('p', null, l.say);
  if (l.how) say.append(' ', Object.assign(el('a', null, 'How they are counted'), { href: l.how }));
  more.append(say);
  li.replaceChildren(key, more);
}

// THE FILM (2026-12-10). One render, 7 s: closed, apart by HOLD, then closing from CLOSING back to the first frame. It plays
// once on arriving, 3.3 s (under WCAG 2.2.2's five), and stops apart with its labels on; the button closes it and opens it
// again, pauses it, and plays it whatever the motion setting (a press is a request: Bill, 2026-11-05). The still picture is
// the frame it stops on, so a film that is late, refused (a phone saving power) or unwanted leaves a finished picture.
// It is fetched WHOLE before it is shown: played as it arrived, a slow line stuttered with the labels off and a lost one
// stuck half open (code review, 2026-12-10). At 0.67 MB there is nothing to gain by starting early.
const HOLD = 100 / 30;
const LABELS = 1.6; // the layers are within a few pixels of their place from here
const CLOSING = 4.8;
const QUIET_MS = 8000; // a line that sends nothing for this long is given up
async function wholeFilm(url) {
  const stop = new AbortController();
  let timer;
  const wait = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), QUIET_MS); };
  wait();
  try {
    const res = await fetch(url, { signal: stop.signal });
    if (!res.ok) throw new Error(`The film answered ${res.status}.`);
    const parts = [];
    const reader = res.body.getReader();
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      parts.push(part.value);
      wait();
    }
    return URL.createObjectURL(new Blob(parts, { type: 'video/mp4' }));
  } finally {
    clearTimeout(timer);
  }
}
/** The picture itself waits for the answer above it, or for a first scroll: fetched with the page it took a slow phone's
    line from the answer, 0.3 s of it (measured 2026-12-10). Its room is kept by the page's CSS from the first frame. It waits
    whole in a <template>, which fetches nothing: an <img> with no src is not HTML (html-validate). */
function showApart() {
  const still = document.getElementById('apart-still');
  const pic = document.querySelector('#apart .apart-pic');
  if (still && pic && !pic.querySelector('img')) pic.prepend(still.content.cloneNode(true));
}
function bindApart() {
  const fig = document.getElementById('apart');
  // The roles said outright (audit 2026-12-17): WebKit drops a list's role under list-style: none, and its items' under
  // display: contents. Set here, as .ap-days and .way-chips are, because html-validate refuses them in the markup.
  const labels = fig?.querySelector('.apart-labels');
  labels?.setAttribute('role', 'list');
  labels?.querySelectorAll(':scope > li').forEach((li) => li.setAttribute('role', 'listitem'));
  const button = document.getElementById('apart-play');
  const pic = fig?.querySelector('.apart-pic');
  if (!pic || !button || !fig.dataset.film) return;
  addEventListener('scroll', showApart, { once: true, passive: true });
  const said = fig.querySelector('.apart-said');
  // The sources open over the picture, so they go when the keyboard moves on or asks (WCAG 2.4.11).
  const sources = fig.querySelector('.apart-foot details');
  sources?.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape' || !sources.open) return;
    sources.open = false;
    sources.querySelector('summary').focus();
  });
  sources?.addEventListener('focusout', (ev) => { if (ev.relatedTarget && !sources.contains(ev.relatedTarget)) sources.open = false; });
  let film = null; // the <video>, once it is what the visitor sees
  let bytes = null;
  let loading = null;
  let was = 0;
  let closing = false; // pressed while apart: on to the closing, then open again
  let seen = false;
  const name = (word) => {
    button.textContent = word;
    button.setAttribute('aria-label', `${word}: the layers coming apart`);
  };
  const busy = (on) => { // aria-disabled, never disabled: a disabled button drops the keyboard's place
    if (on) button.setAttribute('aria-disabled', 'true'); else button.removeAttribute('aria-disabled');
    name(on ? 'Loading' : 'Play');
  };
  const tick = () => {
    const now = film.currentTime;
    if (now < was) closing = false; // back at the first frame
    fig.classList.toggle('is-moving', closing || now < LABELS || now >= CLOSING);
    film.playbackRate = closing && now < CLOSING ? 2.5 : 1; // nothing moves until then, and a press should show at once
    // `now < CLOSING`: a tab left and come back to may have missed the moment, so it goes round once more.
    if (!closing && was < HOLD && now >= HOLD && now < CLOSING) film.pause();
    was = now;
    if (!film.paused) requestAnimationFrame(tick);
  };
  const seek = (v, at) => new Promise((ok, no) => {
    v.addEventListener('seeked', ok, { once: true });
    v.addEventListener('error', no, { once: true });
    v.currentTime = at;
  });
  /** The film on its first frame, not playing. Played for an instant first: an iPhone may draw no frame until then. */
  const load = () => (loading ??= (async () => {
    let v = null;
    try {
      bytes ??= wholeFilm(fig.dataset.film).catch((err) => { bytes = null; throw err; });
      const src = await bytes;
      v = document.createElement('video');
      Object.assign(v, { muted: true, playsInline: true, loop: true, preload: 'auto', src, tabIndex: -1, disablePictureInPicture: true });
      v.setAttribute('aria-hidden', 'true');
      pic.append(v);
      await v.play();
      v.pause();
      await seek(v, 0);
    } catch (err) {
      v?.remove();
      loading = null;
      throw err;
    }
    v.addEventListener('play', () => { was = v.currentTime; name('Pause'); requestAnimationFrame(tick); });
    v.addEventListener('pause', () => { seen ||= v.currentTime >= HOLD; name(seen && v.currentTime >= HOLD && v.currentTime < CLOSING ? 'Play again' : 'Play'); });
    return v;
  })());
  name('Play');
  button.hidden = false;
  button.addEventListener('click', async () => {
    if (button.getAttribute('aria-disabled') === 'true') return;
    if (film && !film.paused) {
      // Stopped before the closing has begun, the layers are still apart: the labels come back (tick's last turn).
      if (film.currentTime < CLOSING) closing = false;
      film.pause();
      return;
    }
    countWay('apart-play');
    said.textContent = '';
    showApart();
    try {
      if (!film) { // from the picture on show: the film's own frame of it, then on
        busy(true);
        const v = await load();
        await seek(v, HOLD);
        film = v;
        fig.classList.add('has-film');
        busy(false);
      }
      closing = film.currentTime >= HOLD - 0.05 && film.currentTime < CLOSING;
      await film.play();
    } catch (err) {
      if (film) return;
      busy(false);
      // A phone saving power may refuse a film that a press asked for some seconds ago; the next press has it ready.
      said.textContent = err?.name === 'NotAllowedError' ? 'The film is ready. Press Play once more.' : 'The film could not load just now. The picture shows where it ends.';
    }
  });
  if (still() || navigator.connection?.saveData || !('IntersectionObserver' in window)) return;
  // Arriving: fetched once the visitor scrolls and the picture is near (it sits just under a first screen, so nearness alone
  // fetched it for everyone), and played when half of it is in view. A visitor who got there before the film did keeps the
  // finished picture: it never closes under someone already reading it.
  // Half of it, or most of the window where the window is too short to hold half (a laptop at 400% zoom): judged on half
  // alone, the film closed the picture there and never opened it, figures and all (code review, 2026-12-10).
  let shown = 0;
  const near = new IntersectionObserver((entries) => {
    if (!entries.some((x) => x.isIntersecting)) return;
    near.disconnect();
    load().then((v) => {
      if (film || shown > 0.2 || button.getAttribute('aria-disabled') === 'true') return;
      film = v;
      fig.classList.add('has-film', 'is-moving');
    }).catch(() => {});
  }, { rootMargin: '900px 0px' });
  const view = new IntersectionObserver((entries) => {
    const at = entries.at(-1);
    shown = at.intersectionRatio;
    const enough = Math.min(at.boundingClientRect.height / 2, (at.rootBounds?.height ?? innerHeight) * 0.75);
    if (at.intersectionRect.height < enough || !film) return;
    view.disconnect();
    if (film.paused && film.currentTime < 0.05) {
      film.play().catch(() => { film = null; fig.classList.remove('has-film', 'is-moving'); });
    }
  }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) });
  addEventListener('scroll', () => near.observe(pic), { once: true, passive: true });
  view.observe(pic);
}

/** The API's tile: the example's own answer as JSON, shortened by devAnswer() as /api/ shortens it. */
function writeJson(env) {
  const pre = document.getElementById('way-json');
  const lines = env ? devAnswer(env)?.lines : null;
  if (!pre || !lines) { document.getElementById('way-api')?.classList.add('no-answer'); return; }
  // Each figure after its ": ", in bold. No lookbehind here: Safari before 16.4 refuses a whole module that holds one.
  pre.replaceChildren(...lines.join('\n').split(/(: )([0-9.-]+)/).map((part, i) => (i % 3 === 2 ? el('b', null, part) : part)));
}

async function fillExample() {
  let engine;
  let ex = null;
  try {
    engine = await import('./home-engine.mjs');
    ex = await engine.exampleAnswer();
  } catch {
    ex = null;
  }
  showApart();
  try { writeJson(ex?.env); } catch (err) { document.getElementById('way-api')?.classList.add('no-answer'); console.error('The API tile shows no answer.', err); }
  const fig = document.getElementById('apart');
  // The picture is of the example's own streets: another example gets no figures from this one's film.
  if (!ex || fig?.dataset.pc !== ex.geo.postcode) { fig?.classList.add('no-answer'); return; }
  const { geo, env } = ex;
  const e = env.environment;
  try {
    const labels = apartLabels(e);
    for (const name of ['aircraft', 'road', 'air']) writeApart(name, labels[name]);
    const first = ['aircraft', 'road', 'air'].find((name) => labels[name]);
    if (first) openApart(first);
    else fig.classList.add('no-answer');
    const year = env.provenance?.['environment.no2AnnualMeanUgm3']?.period;
    if (/^\d{4}$/.test(String(year))) fig.querySelector('[data-apart-year]').textContent = `, ${year}`;
  } catch (err) { console.error('The picture names its layers without their figures.', err); }
  Promise.all([engine.planesFilesFor(geo.postcode), layerSteps()]).then(([[file, info], steps]) => {
    const walk = planesWalk(planesModel(file, info, geo.postcode, undefined, engine.planesNearestAt(geo.latitude, geo.longitude)), steps);
    writeApart('planes', apartLabels(e, walk).planes);
  }).catch((err) => {
    // As the answer above: a file the model cannot read is said in the console, so the page tests still see it.
    console.error('The planes layer has no figure: its files could not be read.', err);
  });
}

/** "Find an area that fits": one real search, its choices as chips and the council areas that fit on a map. */
const FIT_BOX = [390, 300]; // London's own shape, so the picture fills its room on a phone too
async function drawFit() {
  const fig = document.getElementById('way-fit');
  if (!fig) return;
  try {
    const engine = await import('./home-engine.mjs');
    const x = await engine.fitExample({ city: fig.dataset.city, budget: Number(fig.dataset.budget), want: fig.dataset.want }, ...FIT_BOX);
    if (!x) { fig.hidden = true; return; }
    const chips = el('ul', 'way-chips');
    chips.setAttribute('role', 'list');
    chips.append(...x.chips.map((c) => el('li', null, c)));
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${FIT_BOX.join(' ')}`);
    svg.setAttribute('aria-hidden', 'true'); // the line under it says what it shows
    // The areas that fit last, so their dark edge is never under a neighbour's white one.
    for (const p of [...x.paths].sort((a, b) => a.fits - b.fits)) {
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', p.d);
      if (p.fits) path.setAttribute('class', 'is-fit');
      svg.append(path);
    }
    const said = el('figcaption');
    said.append(el('b', null, `${x.fits} of the ${x.total}`), ` council areas in ${x.city} fit${x.fits === 1 ? 's' : ''} this search, shaded.`);
    fig.replaceChildren(chips, svg, said);
  } catch (err) {
    fig.hidden = true;
    console.error('The picture of areas that fit could not be drawn.', err);
  }
}

/** Run once, when the element comes within reach of the screen. */
function whenNear(node, run) {
  if (!node) return;
  if (!('IntersectionObserver' in window)) { run(); return; }
  const io = new IntersectionObserver((entries) => {
    if (entries.some((x) => x.isIntersecting)) { io.disconnect(); run(); }
  }, { rootMargin: '600px 0px' });
  io.observe(node);
}

/** The short films (2026-12-22): which one was opened, by the shelf's own name for it. They open YouTube, so nothing plays
 *  here; the channel's own link beside them is counted by js/count.mjs, like the footer's. */
function countFilms() {
  document.querySelectorAll('.film-list a[data-short]').forEach((a) => a.addEventListener('click', () => countWay(`film-${a.dataset.short}`)));
}

function init() {
  bindApart();
  countFilms();
  // A plain visit has asked for the example already (the map's answer opens on it), so this costs nothing new; a deep
  // link has not, so the section asks only when it comes near the screen.
  whenNear(document.getElementById('walkthrough'), fillExample);
  whenNear(document.getElementById('way-fit'), drawFit);
}

if (typeof document !== 'undefined') init();
