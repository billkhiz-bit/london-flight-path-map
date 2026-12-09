import { test, expect } from '@playwright/test';

test.describe('Core loading', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/map/'); // the full map, at /map/ since 2026-10-06
  });

  test('page loads and loading screen disappears', async ({ page }) => {
    // The loading screen should eventually hide and the app should appear
    await expect(page.locator('#loading')).toBeHidden({ timeout: 15_000 });
    await expect(page.locator('#app')).toBeVisible();
  });

  test('map SVG has at least 20 borough paths', async ({ page }) => {
    await expect(page.locator('#loading')).toBeHidden({ timeout: 15_000 });
    const boroughs = page.locator('#map-svg .borough');
    await expect(boroughs.first()).toBeAttached({ timeout: 10_000 });
    const count = await boroughs.count();
    expect(count).toBeGreaterThanOrEqual(20);
  });

  test('title shows "Underflight"', async ({ page }) => {
    await expect(page.locator('#loading')).toBeHidden({ timeout: 15_000 });
    // THIS SUITE READS THE LIVE SITE (playwright.config.js baseURL), so it holds what is true before and after a deploy:
    // the heading starts with the brand. Its full name, "Underflight: noise and liveability map" (2026-11-11), is held on
    // this clone's index.html by tests/search-guide.mjs.
    // RENAME-DATE: this reads the LIVE site, so it takes either name until the switch is deployed; then Underflight only.
    await expect(page.locator('#map-title-text')).toHaveText(/^(Underflight|Sky Score)/);
  });

  test('the layer toggles are exactly the layers that render', async ({ page }) => {
    // ASSERTS THE SET, NOT A COUNT. This was `toHaveCount(7)` and went red on
    // 2026-08-12 when the transport layer was removed — its markers could not
    // be clicked, because the borough path underneath took the event. A bare
    // count tells you a number changed; it does not say WHICH layer appeared
    // or vanished, and the fix it invites is to edit the number, which is the
    // least informative thing a failing test can ask for.
    //
    // Naming them means a removed layer fails with its own name in the diff,
    // and a new toggle added without a renderer fails too.
    //
    // History: the "live flights" toggle went with the live_flights Lambda in
    // May 2026 (OpenSky licensing); transport went on 2026-08-12; planes
    // (overhead, Bill's pick B2) came on 2026-11-03. This suite reads the LIVE
    // site (playwright.config.js baseURL), so a new toggle is ALLOWED as an
    // extra until its web-deploy, then folded in here (as planes was).
    await expect(page.locator('#loading')).toBeHidden({ timeout: 15_000 });
    const layers = await page
      .locator('.layer-toggle')
      .evaluateAll((els) => els.map((e) => e.dataset.layer).sort());
    expect(layers).toEqual([
      'air-quality',
      'defra-aircraft',
      'defra-road',
      'flood',
      'labels',
      'paths',
      'planes',
    ]);
  });

  test('search input is visible', async ({ page }) => {
    await expect(page.locator('#loading')).toBeHidden({ timeout: 15_000 });
    await expect(page.locator('#search-input')).toBeVisible();
  });
});
