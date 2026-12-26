// In the app, a link to another page of the site opens that page on the site (2026-12-25). Capacitor's Router answers any
// address without a file extension with the app's own index.html, so Privacy, Terms, How it works, the area pages and the
// planes pages only started the map again, with no error anywhere.
//
// Under a Capacitor shim, over file://, for every link the page ships that begins with "/", and one put in afterwards as
// a search's answer does: pressing it leaves it pointing at https://underflight.app. One is really followed, to see the
// browser asked for that address. The name at the top stays the app's own way home. On the WEB no link is touched.
// TEST_INDEX=<path> runs it against another copy of the page (how it was proven red on master's).
import { chromium, devices } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const fileUrl = pathToFileURL(resolve(process.env.TEST_INDEX || 'index.html')).href;
const SITE = 'https://underflight.app';

let failures = 0;
const expect = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}`);
  if (!ok) failures += 1;
};

const browser = await chromium.launch();

async function open(app) {
  const page = await (await browser.newContext({ ...devices['iPhone 13'] })).newPage();
  if (app) {
    await page.addInitScript(() => {
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: {} };
    });
  }
  // Nothing leaves this PC: the site's own pages are answered here, everything else is refused.
  const asked = [];
  await page.route(/^https?:/, (route) => {
    const url = route.request().url();
    if (!url.startsWith(SITE)) return route.abort();
    asked.push(url);
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<title>the site</title>' });
  });
  await page.goto(fileUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction((native) => document.documentElement.classList.contains('is-native') === native, app);
  return { page, asked };
}

// Presses every "/" link without following it, and says where each pointed before and after.
const pressAll = (page) =>
  page.evaluate(() => {
    const later = document.createElement('p');
    later.innerHTML = '<a href="/area/richmond-upon-thames/#air"><b>drawn later</b></a>';
    document.body.append(later);
    window.addEventListener('click', (e) => e.preventDefault());
    // The page takes this one's href away where the name is hidden (a phone's search view): shown, it has it back.
    document.querySelector('.map-title-home').setAttribute('href', '/');
    return [...document.querySelectorAll('a[href^="/"]')].map((a) => {
      const from = a.getAttribute('href');
      (a.querySelector('b') || a).click();
      return { from, to: a.getAttribute('href'), home: a.classList.contains('map-title-home') };
    });
  });

{
  const { page } = await open(true);
  const links = await pressAll(page);
  // The policy and the terms by name: a page that lost them would pass a count.
  for (const needed of ['/privacy', '/terms', '/how-it-works/', '/planes-overhead/', '/area/richmond-upon-thames/#air']) {
    expect(links.some((l) => l.from === needed), `the app's page links ${needed}`);
  }
  const wrong = links.filter((l) => !l.home && l.to !== SITE + l.from);
  expect(wrong.length === 0, `app: all ${links.filter((l) => !l.home).length} links go to the site${wrong.length ? `, not ${JSON.stringify(wrong.slice(0, 4))}` : ''}`);
  const home = links.filter((l) => l.home);
  expect(home.length === 1 && home[0].to === '/', 'app: the name at the top still starts the app');
}
{
  const { page, asked } = await open(true);
  await page.evaluate(() => [...document.querySelectorAll('a[href="/privacy"]')].at(-1).click());
  await page.waitForURL(`${SITE}/**`, { timeout: 5000 }).catch(() => {});
  expect(asked[0] === `${SITE}/privacy`, `app: following Privacy asks for ${asked[0] || page.url()}`);
}
{
  const { page } = await open(false);
  const links = await pressAll(page);
  expect(links.length > 20 && links.every((l) => l.to === l.from), `web: none of the ${links.length} links is touched`);
}

await browser.close();
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
