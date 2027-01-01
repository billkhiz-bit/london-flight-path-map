/**
 * Windows contrast themes (forced colours): legends keep their keys, a selection stays marked (audit I-5, 2026-11-23).
 *
 * Forced colours repaint every fill and border in the theme's few system colours. Measured on the live site that day:
 * the full map's DEFRA scale was an empty white bar, both flight-path lines white, the heliport mark gone and the planes
 * steps empty boxes; the front page's noise ramp vanished, and no selected tab (Check a postcode / Find areas, the
 * walkthrough's steps, curl / Python / JavaScript) nor the active city looked any different from the rest; "Check my
 * area" and "Sign me up" (border 0) read as plain text. axe cannot see any of it.
 *
 * Each element is read twice, in normal colours and with forced colours on (Chromium's emulation), and compared:
 *   - a legend KEY keeps the colour it has in normal colours (a key IS its colour);
 *   - a SELECTED tab or city differs from an unselected one of its row;
 *   - the two filled buttons have a visible edge.
 * Serves the WORKING TREE; RED-PROOF: SKY_INDEX / SKY_HOME serve another copy of the map / the front page.
 * Run: node tests/forced-colours.mjs
 */

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';
import { stubLiveApi } from './stub-live-api.mjs';

/* global switchTab, scoreColor -- page functions, called inside page.evaluate */

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const PORT = 8944;
const MAP = process.env.SKY_INDEX || join(ROOT, 'index.html');
const HOME = process.env.SKY_HOME || join(ROOT, 'home', 'index.html');
const API = process.env.SKY_API || join(ROOT, 'api', 'index.html');
const TYPES = {
  '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript', '.json': 'application/json',
  '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.csv': 'text/csv',
  '.webmanifest': 'application/manifest+json',
};
const server = createServer(async (req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const file = url === '/' ? HOME : url === '/map/' || url === '/index.html' ? MAP : url === '/api/' ? API : join(ROOT, url);
  try {
    const buf = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(buf);
  } catch { res.writeHead(404); res.end('nf'); }
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${PORT}`;

let fail = 0;
/** WCAG contrast between two painted colours ("r,g,b"): a selection must stand 3:1 apart (1.4.11), not merely differ. */
const contrast = (a, b) => {
  const lum = (s) => s.split(',').map(Number).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  if (!a || !b) return 0;
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const apart = (on, off) => contrast(on, off) >= 3;
const check = (name, ok, detail = '') => {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`);
  if (!ok) fail += 1;
};

const browser = await chromium.launch();

/**
 * A colour as PAINTED: blended over the theme's own background (Canvas), so a transparent unselected tab and a white
 * selected one on a white theme read as the same white. Comparing raw values passed on master: forced colours keep
 * alpha, so rgb(255,255,255) "differed" from rgba(255,255,255,0) though the two looked identical.
 * Runs in the page (passed as a string, so the probes can call it).
 */
const PAINTED = `window.__painted = (c) => {
  const probe = document.createElement('div');
  probe.style.backgroundColor = 'Canvas';
  document.body.append(probe);
  const canvas = getComputedStyle(probe).backgroundColor.match(/[\\d.]+/g).map(Number);
  probe.remove();
  const v = (c || '').match(/[\\d.]+/g)?.map(Number);
  if (!v) return null;
  const a = v.length > 3 ? v[3] : 1;
  return v.slice(0, 3).map((x, i) => Math.round(a * x + (1 - a) * canvas[i])).join(',');
};`;

// The front page's planes files are a gitignored build, so they are answered here in their written shape.
const PLANES = {
  'airports.json': { classes: ['westerly', 'easterly', 'mixed'], districts: ['TW9'], bar_full: 400, definition: 'Overhead means more than halfway up the sky (48.5 degrees or more).',
    direction_rule: 'One way.', postcodes_rule: 'PO boxes are left out.', airports: { LHR: { share_pct: { westerly: 56, easterly: 29, mixed: 15 }, months: ['202601', '202608'] } }, credits: ['Flight tracks: adsb.lol (ODbL 1.0)'] },
  'TW9.json': { district: 'TW9', postcodes: { 'TW9 3PZ': { LHR: [287, 4, 168] } }, none: [], approx: [], other: [] },
};

/** Each probe's computed styles in one page, read once with forced colours off and once on. */
async function readBoth(path, ready, probe, { width = 1366, height = 900, setup = null } = {}) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.addInitScript(() => { try { localStorage.setItem('skipgc', 't'); } catch { /* none */ } });
  await stubLiveApi(page); // js/count.mjs counts nothing from localhost, so it is served as it is
  await page.route('**/data/planes/*.json', (r) => {
    const body = PLANES[new URL(r.request().url()).pathname.split('/').pop()];
    return body ? r.fulfill({ json: body }) : r.fulfill({ status: 404, body: '' });
  });
  if (path === '/') await page.route('**/data/planes-layer/index.json', (r) => r.fulfill({ json: { steps: [{ step: 1, from: 10, colour: '#f3c9a2' }, { step: 4, from: 200, colour: '#662809' }] } }));
  await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(ready, null, { timeout: 30000 }).catch(() => {});
  if (setup) await setup(page); // reaches the state to read (a tab, a typed word) once, before either reading
  await page.evaluate(PAINTED);
  // Each read waits out the controls' own transitions (the city buttons ease 0.15 s): read at once, the active city
  // was caught part-way from its dark fill to the highlight.
  await page.emulateMedia({ forcedColors: 'none' });
  await page.waitForTimeout(600);
  const normal = await page.evaluate(probe);
  // A LIGHT and a DARK contrast theme: most contrast users run a dark one, where a selection drawn in the page's own
  // dark fill is a black box on black. On the light theme alone, the active city's misplaced rule read as "different".
  const themes = {};
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ forcedColors: 'active', colorScheme: scheme });
    await page.waitForTimeout(600);
    themes[scheme] = await page.evaluate(probe);
  }
  await page.close();
  return { normal, themes };
}

console.log("The full map's cities: a tablet's buttons, a computer's menu");
{
  const { themes } = await readBoth('/map/', () => document.querySelector('.city-btn.active')?.offsetParent, () => {
    const active = document.querySelector('.city-btn.active');
    const other = [...document.querySelectorAll('.city-btn')].find((b) => b !== active && b.offsetParent);
    const bg = (el) => (el ? window.__painted(getComputedStyle(el).backgroundColor) : null);
    return { activeBg: bg(active), otherBg: bg(other) };
  }, { width: 820, height: 1180 });
  const { themes: menu } = await readBoth('/map/', () => document.querySelectorAll('.city-menu-item').length > 10, () => {
    const tick = (el) => (el ? getComputedStyle(el, '::after') : null);
    const on = document.querySelector('.city-menu-item[aria-pressed="true"]');
    const off = document.querySelector('.city-menu-item[aria-pressed="false"]');
    return {
      drawn: on?.offsetParent !== null && tick(on)?.content !== 'none' && tick(off)?.content === 'none',
      tick: window.__painted(tick(on)?.borderRightColor), ground: window.__painted(getComputedStyle(on).backgroundColor),
    };
  }, { setup: (page) => page.evaluate(() => setCityMenu(true)) });
  for (const [theme, forced] of Object.entries(themes)) {
    check(`(${theme} theme) the active city stands 3:1 apart from the others`, apart(forced.activeBg, forced.otherBg),
      `active ${forced.activeBg}, other ${forced.otherBg}, ${contrast(forced.activeBg, forced.otherBg).toFixed(2)}:1`);
    const m = menu[theme];
    check(`(${theme} theme) the menu's current city has a tick, 3:1 from its row`, m.drawn && apart(m.tick, m.ground), JSON.stringify(m));
  }
}

console.log('The full map');
{
  const { normal, themes } = await readBoth('/map/', () => document.querySelectorAll('.noise-scale-bar > span').length > 0
    && document.querySelector('#persona-bar .persona-btn.active'), () => {
    const cs = (el, p) => (el ? getComputedStyle(el)[p] : null);
    const bg = (el) => window.__painted(cs(el, 'backgroundColor'));
    const onOff = (sel, on) => {
      const all = [...document.querySelectorAll(sel)];
      const a = all.find((b) => b.classList.contains(on));
      const b = all.find((x) => !x.classList.contains(on));
      return { on: bg(a), off: bg(b), found: !!a && !!b };
    };
    return {
      line: cs(document.querySelector('.legend-line'), 'borderTopColor'),
      heli: cs(document.querySelector('#legend-heli-row .legend-dot'), 'backgroundColor'),
      scale: [...document.querySelectorAll('.noise-scale-bar > span')].map((s) => cs(s, 'backgroundColor')),
      steps: [...document.querySelectorAll('#legend-planes-group .legend-swatch[style*="background"]')].map((s) => cs(s, 'backgroundColor')),
      persona: onOff('#persona-bar .persona-btn', 'active'),
      card: onOff('#fc-probe-card .ac-prof', 'on'),
      tiles: (() => {
        const box = document.getElementById('fc-probe-tiles');
        const q = (s) => box?.querySelector(s);
        const score = box?.lastElementChild; // the score's own .t-bar, outside any .t-bars
        return {
          stripOn: bg(q('.t-strip span.on')), stripOff: bg(q('.t-strip span:not(.on)')),
          squareOn: bg(q('.t-squares i.on')), squareOff: bg(q('.t-squares i:not(.on)')),
          here: bg(q('.t-bars i.here')), yard: bg(q('.t-bars i.yard')), track: bg(q('.t-bars .t-track')),
          score: bg(score?.querySelector('.t-track i')), scoreTrack: bg(score?.querySelector('.t-track')),
          hourOn: window.__painted(cs(q('.hours-chart rect.is-pick'), 'fill')), hourOff: window.__painted(cs(q('.hours-chart rect:not(.is-pick)'), 'fill')),
          hourEdge: window.__painted(cs(q('.hours-chart rect:not(.is-pick)'), 'stroke')),
        };
      })(),
    };
  }, {
    // Rankings' profile chips are the page's own; the answer card's are drawn only after a search, so one card is added
    // in the markup its builder writes (index.html, `.ac-profs` / `.ac-prof`): the rule under test is the CSS.
    // The tiles' pictures (audit M-11, 2026-11-27) are drawn by THEIR builder, pictureHtml() in js/panel-findings.mjs,
    // one of each kind that paints a fill, the score's bar coloured by the page's own scoreColor() as the panel does.
    setup: (page) => page.evaluate(async () => {
      switchTab('ranking');
      document.getElementById('sidebar-content')?.insertAdjacentHTML('beforeend', '<div class="answer-card" id="fc-probe-card"><div class="ac-profs">'
        + '<button type="button" class="ac-prof on" aria-pressed="true">Family</button>'
        + '<button type="button" class="ac-prof" aria-pressed="false">Commuter</button></div></div>');
      const { pictureHtml } = await import('/js/panel-findings.mjs');
      const { hoursHtml } = await import('/js/planes-hours.mjs');
      // The viewing-time bars (2026-12-31), drawn by their own builder; before the score, which the probe reads as the last.
      const day = { code: 'LHR', name: 'Heathrow', edge: false, sharePct: { westerly: 60 }, rows: [
        { kind: 'westerly', label: 'Flying west', words: 'flying west', days: 9, of: 9, by: Array(17).fill(20), night: 3, side: '' }] };
      const hours = { postcode: 'TW9 3PZ', hours: Array.from({ length: 17 }, (_, i) => 6 + i), switchAt: 15, airports: [day] };
      const tiles = [
        pictureHtml({ kind: 'strip', scale: 'road', current: 'high', tone: 'bad' }),
        pictureHtml({ kind: 'share', pct: 40, of: 'postcodes in this district' }),
        pictureHtml({ kind: 'bars', rows: [{ label: 'This postcode', value: 58, text: '58 dB', here: true }, { label: 'WHO guideline', value: 53, text: '53 dB' }] }),
        pictureHtml({ kind: 'hours', html: hoursHtml(day, hours, { id: 'fc-hours', hour: 11 }) }),
        pictureHtml({ kind: 'score', name: 'Quiet Skies', value: 6.4 }, { scoreColour: scoreColor }),
      ].join('');
      document.getElementById('sidebar-content')?.insertAdjacentHTML('beforeend', `<div id="fc-probe-tiles">${tiles}</div>`);
    }),
  });
  for (const [theme, forced] of Object.entries(themes)) {
    const t = `(${theme} theme)`;
    check(`${t} a flight-path line keeps its colour`, !!normal.line && forced.line === normal.line, `${normal.line} -> ${forced.line}`);
    check(`${t} the heliport mark keeps its colour`, !!normal.heli && forced.heli === normal.heli, `${normal.heli} -> ${forced.heli}`);
    check(`${t} the DEFRA scale keeps every colour`, normal.scale.length > 5 && JSON.stringify(forced.scale) === JSON.stringify(normal.scale),
      `${normal.scale.length} blocks; first ${normal.scale[0]} -> ${forced.scale[0]}`);
    check(`${t} the planes steps keep their colours`, normal.steps.length === 4 && JSON.stringify(forced.steps) === JSON.stringify(normal.steps),
      JSON.stringify(forced.steps));
    for (const [name, p] of [["Rankings' chosen profile", forced.persona], ["the answer card's chosen profile", forced.card]]) {
      check(`${t} ${name} stands 3:1 apart from the others`, p.found && apart(p.on, p.off), `${JSON.stringify(p)} ${contrast(p.on, p.off).toFixed(2)}:1`);
    }
    // M-11: forced colours paint every background the theme's Canvas, so a bar sat invisible on its track and the
    // strip's choice was bold alone. Each picture's mark must stand 3:1 from what it is read against, as painted.
    const k = forced.tiles;
    for (const [name, a, b] of [
      ["a tile's rating strip: the chosen word against the others", k.stripOn, k.stripOff],
      ["a tile's 100 squares: a counted square against an empty one", k.squareOn, k.squareOff],
      ["a tile's bar for this postcode against its track", k.here, k.track],
      ["a tile's yardstick bar against its track", k.yard, k.track],
      ["a tile's score bar against its track", k.score, k.scoreTrack],
      ["the viewing hour's bar against the other hours", k.hourOn, k.hourOff],
      ["another hour's outline against its own inside", k.hourEdge, k.hourOff],
    ]) {
      check(`${t} ${name} stands 3:1 apart`, !!a && !!b && apart(a, b), `${a} on ${b}, ${contrast(a, b).toFixed(2)}:1`);
    }
  }
}

console.log('The full map on a small phone (400 px)');
{
  // The dark legend's light key edge (M-14) lives in @media (max-width: 480px), more specific than the forced edge:
  // placed after it, it won, and on a LIGHT contrast theme the keys' edge was near-white on the theme's white.
  const { themes } = await readBoth('/map/', () => document.querySelectorAll('.map-legend .legend-swatch').length > 0, () => {
    const probe = document.createElement('div');
    probe.style.backgroundColor = 'Canvas';
    document.body.append(probe);
    const canvas = window.__painted(getComputedStyle(probe).backgroundColor);
    probe.remove();
    const sw = document.querySelector('.map-legend .legend-swatch');
    return { edge: window.__painted(sw ? getComputedStyle(sw).borderTopColor : null), canvas };
  }, { width: 400, height: 844 });
  for (const [theme, forced] of Object.entries(themes)) {
    check(`(${theme} theme) a legend key's edge stands 3:1 from the theme's background`, apart(forced.edge, forced.canvas),
      `edge ${forced.edge} on ${forced.canvas}, ${contrast(forced.edge, forced.canvas).toFixed(2)}:1`);
  }
}

console.log('The front page');
{
  const { normal, themes } = await readBoth('/', () => document.querySelectorAll('.legend .ramp b').length > 0
    && document.querySelector('#apart-aircraft .ap-bar') && document.querySelector('#apart-planes .ap-bar'), () => {
    const cs = (el, p) => (el ? getComputedStyle(el)[p] : null);
    const pair = (sel) => {
      const all = [...document.querySelectorAll(sel)];
      const on = all.find((b) => b.getAttribute('aria-selected') === 'true');
      const off = all.find((b) => b.getAttribute('aria-selected') !== 'true');
      return { on: window.__painted(cs(on, 'backgroundColor')), off: window.__painted(cs(off, 'backgroundColor')), found: !!on && !!off };
    };
    const edge = (el) => (el ? { w: getComputedStyle(el).borderTopWidth, s: getComputedStyle(el).borderTopStyle } : null);
    return {
      ramp: [...document.querySelectorAll('.legend .ramp b')].map((b) => cs(b, 'backgroundColor')),
      tabs: pair('.tabs [role="tab"]'),
      pick: pair('#pc-list [role="option"]'),
      check: edge(document.querySelector('form.check button')), news: edge(document.querySelector('.news-row button')),
      bar: (() => {
        // A bar's mark may be seen by its fill or by its edge (an outline), so each is read.
        const seen = (el) => {
          if (!el) return null;
          const s = getComputedStyle(el);
          return { core: window.__painted(s.backgroundColor), edge: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 1 ? window.__painted(s.outlineColor) : null };
        };
        const read = (bar) => ({ track: seen(bar), fill: seen(bar?.querySelector('i')), mark: seen(bar?.querySelector('b')) });
        return { california: read(document.querySelector('#fc-probe-bars .bar')), layer: read(document.querySelector('#apart-aircraft .ap-bar')),
          days: [...document.querySelectorAll('#apart-planes .ap-bar')].map(read) };
      })(),
    };
  }, {
    // The postcode box's suggestions, reached as a visitor reaches them: "man" offers Manchester and Greater Manchester
    // from the page's own places, and the arrow key picks the first.
    setup: async (page) => {
      await page.click('#pc');
      await page.keyboard.type('man');
      await page.waitForFunction(() => document.querySelectorAll('#pc-list [role="option"]').length > 1, null, { timeout: 15000 }).catch(() => {});
      await page.keyboard.press('ArrowDown');
      // A Bay Area city's bars against California (audit M-11): drawn only for a Bay Area answer, so one row is placed in
      // the markup bayCompareHtml() in js/home-engine.mjs writes; the rule under test is the CSS.
      await page.evaluate(() => document.querySelector('main')?.insertAdjacentHTML('beforeend', '<div id="fc-probe-bars"><div class="row"><span>Crime, per 1,000 a year</span>'
        + '<span class="bar" role="img" aria-label="Palo Alto 18.2; California as a whole 21.4"><i style="width:43%"></i><b style="left:50%"></b></span>'
        + '<span class="val">18.2<small>California 21.4</small></span></div></div>'));
    },
  });
  for (const [theme, forced] of Object.entries(themes)) {
    const t = `(${theme} theme)`;
    check(`${t} the map's noise ramp keeps every colour`, normal.ramp.length > 3 && JSON.stringify(forced.ramp) === JSON.stringify(normal.ramp),
      `${normal.ramp.length} steps; first ${normal.ramp[0]} -> ${forced.ramp[0]}`);
    for (const [name, p] of [['Check a postcode / Find areas', forced.tabs], ["the postcode box's suggestions", forced.pick]]) {
      check(`${t} the selected tab of ${name} stands 3:1 apart from the others`, p.found && apart(p.on, p.off), `${JSON.stringify(p)} ${contrast(p.on, p.off).toFixed(2)}:1`);
    }
    for (const [name, e] of [['"Check my area"', forced.check], ['"Sign me up"', forced.news]]) {
      check(`${t} ${name} has a visible edge`, !!e && e.s !== 'none' && parseFloat(e.w) >= 1, JSON.stringify(e));
    }
    // M-11: the bar against California vanished (fill and track both Canvas). The fill must stand 3:1 from the track,
    // and California's mark from BOTH, by its fill or its edge, since it sits on the fill or the track by the figure.
    // The layers' bars in "One street, taken apart" are the same picture against the WHO's guideline (2026-12-10).
    const best = (m, against) => Math.max(...[m?.core, m?.edge].filter(Boolean).map((c) => contrast(c, against)), 0);
    for (const [name, line, { track, fill, mark }] of [['a Bay Area bar', "California's mark", forced.bar.california], ["a layer's bar", "the guideline's line", forced.bar.layer]]) {
      check(`${t} ${name}'s fill stands 3:1 from its track`, !!fill && !!track && apart(fill.core, track.core), JSON.stringify({ track, fill }));
      check(`${t} ${line} stands 3:1 from the fill and from the track`, !!mark && best(mark, fill?.core) >= 3 && best(mark, track?.core) >= 3,
        `${best(mark, fill?.core).toFixed(2)}:1 on the fill, ${best(mark, track?.core).toFixed(2)}:1 on the track; ${JSON.stringify(mark)}`);
    }
    // These carry the planes layer's colour in their own style, which a plain rule cannot reach.
    check(`${t} the planes' bars stand 3:1 from their tracks`, forced.bar.days.length === 3 && forced.bar.days.every((b) => !!b.fill && apart(b.fill.core, b.track.core)), JSON.stringify(forced.bar.days));
  }
}

console.log('The API page');
{
  // /api/ carries the front page's code tabs and postcode box but had no forced-colours rule at all (code review
  // 2026-11-24). Its box offers only real postcodes from postcodes.io, which a test must not ask, so two rows are placed
  // in its list in the markup js/place-box.mjs writes: the rule under test is the CSS.
  const { themes } = await readBoth('/api/', () => document.querySelector('.code-tabs button[aria-selected="true"]'), () => {
    const bg = (el) => window.__painted(el ? getComputedStyle(el).backgroundColor : null);
    const pair = (sel) => {
      const all = [...document.querySelectorAll(sel)];
      const on = all.find((b) => b.getAttribute('aria-selected') === 'true');
      const off = all.find((b) => b.getAttribute('aria-selected') !== 'true');
      return { on: bg(on), off: bg(off), found: !!on && !!off };
    };
    return { code: pair('.code-tabs button'), pick: pair('#try-list [role="option"]') };
  }, {
    setup: (page) => page.evaluate(() => {
      const list = document.getElementById('try-list');
      if (!list) return;
      list.hidden = false;
      list.innerHTML = '<div role="option" class="pc-opt" aria-selected="true"><span><mark>TW9</mark> 3PZ</span><small>Richmond upon Thames</small></div>'
        + '<div role="option" class="pc-opt" aria-selected="false"><span><mark>TW9</mark> 3PA</span><small>Richmond upon Thames</small></div>';
    }),
  });
  for (const [theme, forced] of Object.entries(themes)) {
    for (const [name, p] of [['curl / Python / JavaScript', forced.code], ["the postcode box's suggestions", forced.pick]]) {
      check(`(${theme} theme) the selected one of ${name} stands 3:1 apart from the others`, p.found && apart(p.on, p.off),
        `${JSON.stringify(p)} ${contrast(p.on, p.off).toFixed(2)}:1`);
    }
  }
}

await browser.close();
server.close();
console.log('');
if (fail) {
  console.error(`FAIL: ${fail} forced-colours check(s) failed`);
  process.exit(1);
}
console.log('OK: legends keep their keys and selections stay marked in a Windows contrast theme');
