// Switches the full map to a city and waits until the page says the switch has ended, and how.
//
// Not `page.evaluate((id) => switchCity(id), id)`: that leaves the browser's debugging link holding the switch's promise,
// which now and then is cleared away before its reply is sent ("Promise was collected"), although the city is drawn.
// Playwright words that as "Execution context was destroyed, most likely because of a navigation", so map-fit.mjs, 120
// switches a run, stopped as if the page had reloaded. Measured on 31 December 2026: 3 replies lost in 576 switches with
// the map's streets, none in 576 without them, too few to say the streets matter. The city was drawn all three times.
/* global switchCity, currentCity */

export async function toCity(page, id) {
  await page.evaluate((id) => {
    const mine = (window.__toCity = { id, ended: null });
    // Returns nothing on purpose: the page keeps the outcome, and it is read below.
    switchCity(id).then(
      () => (mine.ended = 'drawn'),
      (e) => (mine.ended = `switchCity('${id}') failed: ${(e && e.stack) || e}`)
    );
  }, id);
  await page.waitForFunction(() => window.__toCity.ended, null, { timeout: 20000 });
  const said = await page.evaluate(() => ({
    ended: window.__toCity.ended,
    city: currentCity,
    outlines: document.querySelectorAll('#map-svg path.borough').length,
  }));
  if (said.ended !== 'drawn') throw new Error(said.ended);
  if (said.city !== id || !said.outlines) {
    throw new Error(`asked the map for ${id}: it shows ${said.city} with ${said.outlines} outlines`);
  }
}
