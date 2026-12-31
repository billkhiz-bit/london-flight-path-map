// "Score where I am" says how every tap ended (iOS 1.0.22, Bill's yes 2026-11-26). The native-only button used to go
// quiet when no UK postcode was found or anything failed, the reason only in the console: a reviewer outside the UK
// would tap it and see nothing happen. Each ending is reached ON PURPOSE under a Capacitor shim, with postcodes.io
// answered in the page:
//   none      GPS gives a Cupertino point; postcodes.io answers 200 with result null -> the "works in the UK" words
//   refused   GPS rejects (permission denied, timeout)                              -> the "could not be read" words
//   outage    a London point; postcodes.io answers 500 (JSON, as it does)           -> "could not be read", NOT "none"
//   found     a London point; postcodes.io names TW4 6EX                            -> the box holds it, no words
// and for each: the words in the hint under the search box AND the screen-reader status line, the button back to
// itself (no aria-disabled), the hint restored once the box is typed in. While GPS is pending the button is busy
// through aria-disabled and KEEPS keyboard focus (audit M-11: a disabled button drops focus to <body>).
// TEST_INDEX=<path> runs it against another copy of the page (how it was proven red on master's).
import { chromium, devices } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const fileUrl = pathToFileURL(resolve(process.env.TEST_INDEX || 'index.html')).href;
const iPhone = devices['iPhone 13'];
const NONE = 'Score where I am works in the UK. Search a place or postcode instead.';
const FAILED = 'Your location could not be read. Search a place or postcode instead.';
const POINTS = {
  cupertino: { latitude: 37.3349, longitude: -122.009 },
  hounslow: { latitude: 51.4638, longitude: -0.4071 },
  // Audit 2026-11-27: a UK point more than 100 m from any postcode's centre. postcodes.io's reverse lookup reaches
  // 100 m unless asked for more, so the app told a walker in Richmond Park "Score where I am works in the UK".
  // Read live that day: no radius -> result null; radius=2000 -> TW10 5HR at 745 m.
  richmondPark: { latitude: 51.443, longitude: -0.275 },
};

let failures = 0;
const expect = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}`);
  if (!ok) failures += 1;
};

// platform 'app' answers through a Capacitor shim; 'web' through a stand-in for the browser's navigator.geolocation
// (the website's full map, 2026-12-07), or, with real: true, through Chromium's own geolocation, given (context
// geolocation + permission) or refused (no permission granted).
async function run(name, { gps, postcodes, hold = false, platform = 'app', real = false, context = {} }) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...iPhone, ...context });
  const page = await ctx.newPage();
  const point = POINTS[gps] || POINTS.hounslow;
  if (platform === 'web' && !real) {
    await page.addInitScript(([gpsMode, pt, holdIt]) => {
      let release;
      window.__geoHeld = new Promise((r) => { release = r; });
      window.__geoRelease = () => release();
      const stand = {
        getCurrentPosition(ok, no) {
          (async () => {
            if (holdIt) await window.__geoHeld;
            if (gpsMode === 'refuse') return no({ code: 1, message: 'User denied Geolocation' });
            return ok({ coords: pt, timestamp: Date.now() });
          })();
        },
        watchPosition: () => 0,
        clearWatch: () => {},
      };
      Object.defineProperty(Navigator.prototype, 'geolocation', { configurable: true, get: () => stand });
    }, [gps === 'refuse' ? 'refuse' : 'give', point, hold]);
  }
  if (platform === 'app') await page.addInitScript(([gpsMode, point, holdIt]) => {
    let release;
    window.__geoHeld = new Promise((r) => { release = r; });
    window.__geoRelease = () => release();
    window.Capacitor = {
      isNativePlatform: () => true,
      getPlatform: () => 'ios',
      Plugins: {
        Geolocation: {
          getCurrentPosition: async () => {
            if (holdIt) await window.__geoHeld;
            if (gpsMode === 'refuse') throw new Error('User denied location permission');
            return { coords: point };
          },
        },
      },
    };
  }, [gps === 'refuse' ? 'refuse' : 'give', point, hold]);
  // Nothing leaves the test: postcodes.io is answered here, every other remote request is refused.
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith('file:')) return route.continue();
    if (url.startsWith('https://api.postcodes.io/postcodes?')) {
      const answer = typeof postcodes === 'function' ? postcodes(url) : postcodes;
      return route.fulfill({ status: answer.status, contentType: 'application/json', body: JSON.stringify(answer.body) });
    }
    return route.abort();
  });
  await page.goto(fileUrl, { waitUntil: 'load' }).catch(() => {});
  await page.waitForFunction(() => {
    const b = document.getElementById('locate-me');
    return b && !b.hidden;
  }, null, { timeout: 15000 });
  const hintBefore = await page.textContent('#search-hint');
  await page.focus('#locate-me');
  await page.keyboard.press('Enter');
  if (hold) {
    // A page that never marks the button busy fails here as a check, not as a timeout.
    await page.waitForFunction(() => document.getElementById('locate-me').getAttribute('aria-disabled') === 'true',
      null, { timeout: 5000 }).catch(() => {});
    const busy = await page.evaluate(() => {
      const b = document.getElementById('locate-me');
      return { focused: document.activeElement === b, disabled: b.disabled, text: b.textContent.trim() };
    });
    expect(busy.focused && !busy.disabled && busy.text === '…', `${name}: busy through aria-disabled, focus kept on the button`);
    await page.evaluate(() => window.__geoRelease());
  }
  await page.waitForFunction(() => document.getElementById('locate-me').getAttribute('aria-disabled') !== 'true',
    null, { timeout: 15000 });
  if (real) {
    // Chromium's own geolocation answers asynchronously; wait for its ending to land (words or a postcode).
    await page.waitForFunction(() => document.getElementById('search-input').value
      || /Search a place or postcode instead/.test(document.getElementById('search-hint').textContent), null,
    { timeout: 15000 }).catch(() => {});
  }
  await page.waitForTimeout(200);
  const after = await page.evaluate(() => ({
    hint: document.getElementById('search-hint').textContent.trim(),
    status: document.getElementById('result-status').textContent.trim(),
    box: document.getElementById('search-input').value,
    button: document.getElementById('locate-me').textContent.trim(),
    hintShown: (() => {
      const h = document.getElementById('search-hint');
      const r = h.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(h).display !== 'none';
    })(),
  }));
  await browser.close().catch(() => {});
  return { page, hintBefore: hintBefore.trim(), after, browser };
}

async function saidCase(name, opts, words) {
  const { hintBefore, after } = await run(name, opts);
  expect(after.hint === words, `${name}: the hint says "${words.slice(0, 40)}..." (got "${after.hint.slice(0, 60)}")`);
  expect(after.hintShown, `${name}: the hint is on screen`);
  expect(after.status === words, `${name}: the screen-reader status says the same`);
  expect(after.button === '◎' || after.button === '◎', `${name}: the button is itself again (got "${after.button}")`);
  return hintBefore;
}

await saidCase('none', { gps: 'cupertino', postcodes: { status: 200, body: { status: 200, result: null } } }, NONE);
await saidCase('refused', { gps: 'refuse', postcodes: { status: 200, body: { status: 200, result: null } } }, FAILED);
await saidCase('outage', { gps: 'hounslow', postcodes: { status: 500, body: { status: 500, error: 'Internal error' } } },
  FAILED);
await saidCase('busy', { gps: 'cupertino', postcodes: { status: 200, body: { status: 200, result: null } }, hold: true },
  NONE);

// found: the postcode goes into the box and no locate words appear.
{
  const { hintBefore, after } = await run('found', {
    gps: 'hounslow', postcodes: { status: 200, body: { status: 200, result: [{ postcode: 'TW4 6EX' }] } },
  });
  expect(after.box === 'TW4 6EX', `found: the box holds TW4 6EX (got "${after.box}")`);
  expect(after.hint !== NONE && after.hint !== FAILED, 'found: no locate words in the hint');
  expect(hintBefore.length > 0, 'found: the page had a hint to begin with');
}

// park: a UK point 745 m from the nearest postcode is found, never told it is outside the UK. The stub answers as
// postcodes.io does: nothing within its default 100 m, TW10 5HR when the request reaches 745 m or more.
{
  const { after } = await run('park', {
    gps: 'richmondPark',
    postcodes: (url) => {
      const radius = Number(new URL(url).searchParams.get('radius') || 100);
      return radius >= 745
        ? { status: 200, body: { status: 200, result: [{ postcode: 'TW10 5HR', distance: 745 }] } }
        : { status: 200, body: { status: 200, result: null } };
    },
  });
  expect(after.box === 'TW10 5HR', `park: a UK point 745 m from a postcode finds TW10 5HR (got "${after.box}")`);
  expect(after.hint !== NONE, 'park: never told "works in the UK" while in the UK');
}

// THE WEBSITE (2026-12-07, Bill's pick A of claude.ai/artifact/F2Sdy52NPMeG9MWFrTPD3q): the same button and the same
// endings on the full map, through the browser's geolocation. Each reached on purpose, as the app's are.
const NULL_RESULT = { status: 200, body: { status: 200, result: null } };
const OUTAGE = { status: 500, body: { status: 500, error: 'Internal error' } };
const TW4 = { status: 200, body: { status: 200, result: [{ postcode: 'TW4 6EX' }] } };
await saidCase('web none', { platform: 'web', gps: 'cupertino', postcodes: NULL_RESULT }, NONE);
await saidCase('web refused', { platform: 'web', gps: 'refuse', postcodes: NULL_RESULT }, FAILED);
await saidCase('web outage', { platform: 'web', gps: 'hounslow', postcodes: OUTAGE }, FAILED);
await saidCase('web busy', { platform: 'web', gps: 'cupertino', postcodes: NULL_RESULT, hold: true }, NONE);
{
  const { after } = await run('web found', { platform: 'web', gps: 'hounslow', postcodes: TW4 });
  expect(after.box === 'TW4 6EX', `web found: the box holds TW4 6EX (got "${after.box}")`);
  expect(after.hint !== NONE && after.hint !== FAILED, 'web found: no locate words in the hint');
}
// Chromium's OWN geolocation, the way a visitor reaches it: permission given, then refused (none granted).
{
  const { after } = await run('web real found', { platform: 'web', real: true, postcodes: TW4,
    context: { geolocation: POINTS.hounslow, permissions: ['geolocation'] } });
  expect(after.box === 'TW4 6EX', `web real found: the browser's own position finds TW4 6EX (got "${after.box}")`);
}
await saidCase('web real refused', { platform: 'web', real: true, postcodes: NULL_RESULT, context: { permissions: [] } },
  FAILED);

// A browser without geolocation never sees the button: a control that could only fail is not offered.
{
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ ...iPhone })).newPage();
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'geolocation', { configurable: true, get: () => undefined });
  });
  await page.route('**/*', (route) => (route.request().url().startsWith('file:') ? route.continue() : route.abort()));
  await page.goto(fileUrl, { waitUntil: 'load' }).catch(() => {});
  await page.waitForFunction(() => document.readyState === 'complete', null, { timeout: 15000 });
  await page.waitForTimeout(300);
  const hidden = await page.evaluate(() => document.getElementById('locate-me').hidden);
  expect(hidden, 'web, no geolocation: the button stays hidden');
  await browser.close();
}

// Where it stands on the website: on screen, clear of Layers, the legend and the search card on a phone (the app's
// own spot: measured 2026-12-07, about 22 px above Layers on a 390 phone), and under the zoom buttons on a desktop.
for (const [label, context] of [
  ['phone 390', { ...iPhone }],
  ['phone 320x568', { ...iPhone, viewport: { width: 320, height: 568 } }],
  // A phone on its side: no room above Layers, so the button stands beside it (it sat under the search card).
  ['phone 568x320', { ...iPhone, viewport: { width: 568, height: 320 } }],
  // Taller on its side: its usual spot is clear here, so it stays (beside Layers it covered a result message's line).
  ['phone 844x390', { ...iPhone, viewport: { width: 844, height: 390 } }],
  // The layers are a list there, always open: the button stood on two of them until 2026-12-31.
  ['tablet 820x1180', { ...iPhone, viewport: { width: 820, height: 1180 } }],
  ['tablet 600x960', { ...iPhone, viewport: { width: 600, height: 960 } }],
  ['desktop 1366', { viewport: { width: 1366, height: 860 } }],
]) {
  const browser = await chromium.launch();
  const page = await (await browser.newContext(context)).newPage();
  await page.route('**/*', (route) => (route.request().url().startsWith('file:') ? route.continue() : route.abort()));
  await page.goto(fileUrl, { waitUntil: 'load' }).catch(() => {});
  const shown = await page.waitForFunction(() => {
    const b = document.getElementById('locate-me');
    return b && !b.hidden && b.getBoundingClientRect().width > 0;
  }, null, { timeout: 15000 }).then(() => true, () => false);
  expect(shown, `web ${label}: the button is shown`);
  if (!shown) { await browser.close(); continue; }
  const m = await page.evaluate(() => {
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || s.display === 'none' || s.visibility === 'hidden') return null;
      return { l: r.left, t: r.top, r: r.right, b: r.bottom };
    };
    return {
      vw: innerWidth, vh: innerHeight,
      me: box(document.getElementById('locate-me')),
      others: {
        layers: box(document.getElementById('layers-trigger')),
        legend: box(document.querySelector('.map-legend .legend-toggle')) || box(document.querySelector('.map-legend')),
        'the list of layers': box(document.querySelector('.layer-toggles')),
        search: box(document.querySelector('.search-box')),
      },
      reset: box(document.getElementById('zoom-reset')),
    };
  });
  const me = m.me;
  expect(me.l >= 0 && me.t >= 0 && me.r <= m.vw && me.b <= m.vh, `web ${label}: the button is inside the screen`);
  for (const [what, o] of Object.entries(m.others)) {
    if (!o) continue;
    const overlap = me.l < o.r && o.l < me.r && me.t < o.b && o.t < me.b;
    expect(!overlap, `web ${label}: the button is clear of ${what}`);
  }
  if (label.startsWith('desktop')) {
    expect(m.reset && Math.abs(m.reset.l - me.l) <= 2 && me.t >= m.reset.b,
      `web ${label}: the button sits under the zoom buttons`);
  } else if (label.startsWith('tablet')) {
    expect(!!m.others['the list of layers'] && !m.others.layers, `web ${label}: the layers are a list here`);
  } else {
    // It leaves its usual spot above Layers only where that spot would meet the search card (under 374 px tall):
    // moved on every short screen, it sat over a result message's first line at 844x390.
    const lay = m.others.layers;
    const above = !!lay && me.b <= lay.t && me.l >= lay.l && me.r <= lay.r;
    const beside = !!lay && me.r <= lay.l && Math.abs((me.t + me.b) / 2 - (lay.t + lay.b) / 2) <= 2;
    const want = m.vh < 374 ? 'beside' : 'above';
    expect(want === 'beside' ? beside : above, `web ${label}: the button stands ${want} Layers`);
    // The Layers popover opens over the button's corner: the button steps aside while it is open, and comes back.
    // The trigger's state is SET here: this file:// page loads no map data, so init() never binds its click
    // (measured 2026-12-07: a click left aria-expanded "false"). tests/responsive.mjs opens it for real, over a server,
    // and finds any control it covers ("layers open").
    const visibilityWhen = (expanded) => page.evaluate((x) => {
      document.getElementById('layers-trigger').setAttribute('aria-expanded', x);
      return getComputedStyle(document.getElementById('locate-me')).visibility;
    }, expanded);
    const open = await visibilityWhen('true');
    const shut = await visibilityWhen('false');
    expect(open === 'hidden' && shut === 'visible',
      `web ${label}: hidden while Layers is open, back when it closes (got ${open}, then ${shut})`);
  }
  await browser.close();
}

// restore: typing in the box brings the usual hint back.
{
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...iPhone });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios',
      Plugins: { Geolocation: { getCurrentPosition: async () => { throw new Error('denied'); } } } };
  });
  await page.route('**/*', (route) => (route.request().url().startsWith('file:') ? route.continue() : route.abort()));
  await page.goto(fileUrl, { waitUntil: 'load' }).catch(() => {});
  await page.waitForFunction(() => !document.getElementById('locate-me').hidden, null, { timeout: 15000 });
  const usual = (await page.textContent('#search-hint')).trim();
  await page.focus('#locate-me');
  await page.keyboard.press('Enter');
  await page.waitForFunction((w) => document.getElementById('search-hint').textContent.trim() === w, FAILED,
    { timeout: 15000 }).catch(() => {});
  await page.focus('#search-input');
  await page.keyboard.type('T');
  const back = (await page.textContent('#search-hint')).trim();
  expect(back === usual, `restore: typing brings the usual hint back (got "${back.slice(0, 60)}")`);
  await browser.close();
}

// One name (audit M-10, Bill's pick A, 2026-12-11, claude.ai/artifact/JCeGxhUVP4uKuxAT5vDnmU): the messages name the
// button "Score where I am", so its accessible name and its tooltip say exactly that. It showed only "◎", was named
// "Score my current location using GPS" and titled "Score my current location", so a speech-input user saying
// "click Score where I am" reached nothing. The name is read off the message's own words, never typed twice.
{
  const name = NONE.split(' works in the UK')[0];
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...iPhone });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios',
      Plugins: { Geolocation: { getCurrentPosition: async () => { throw new Error('denied'); } } } };
  });
  await page.route('**/*', (route) => (route.request().url().startsWith('file:') ? route.continue() : route.abort()));
  await page.goto(fileUrl, { waitUntil: 'load' }).catch(() => {});
  await page.waitForFunction(() => !document.getElementById('locate-me').hidden, null, { timeout: 15000 });
  const byName = await page.getByRole('button', { name, exact: true }).evaluateAll((els) => els.map((e) => e.id));
  const title = await page.getAttribute('#locate-me', 'title');
  expect(name === 'Score where I am' && byName.length === 1 && byName[0] === 'locate-me',
    `one name: "${name}" reaches the button by its accessible name (got ${JSON.stringify(byName)})`);
  expect(title === name, `one name: the tooltip says it too (got "${title}")`);
  await browser.close();
}

if (failures) {
  console.log(`\nFAIL: ${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nPASS: every ending of Score where I am is said, in the app and on the website, and the button keeps focus while busy');
