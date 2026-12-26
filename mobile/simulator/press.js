// Presses one thing in the app, for the simulator check (mobile/simulator/check.sh): `simctl` can open an app and
// photograph it, but cannot tap. add-press.mjs puts this into a COPY of the built app, with the step's name in place of
// __STEP__; copy-web.mjs never reads this folder, so it cannot reach the app we ship
// (tests/test_ios_build_settings.py).
(() => {
  const step = '__STEP__';
  const press = {
    search() {
      const box = document.getElementById('search-input');
      box.value = 'TW9 3PZ';
      box.dispatchEvent(new Event('input', { bubbles: true }));
      box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    },
    locate() {
      document.getElementById('locate-me').click();
    },
    privacy() {
      // The site's page, in the phone's browser: until 2026-12-25 it started the app's map again.
      document.querySelector('a[href="/privacy"]').click();
    },
    rankings() {
      document.querySelector('.mobile-nav-btn[data-mview="ranking"]').click();
    },
  }[step];
  // The page is ready once its map is drawn and the location button, hidden until its handler is bound, shows.
  const timer = setInterval(() => {
    const drawn = document.querySelectorAll('#map-container svg path').length > 30;
    if (!drawn || document.getElementById('locate-me').hidden) return;
    clearInterval(timer);
    setTimeout(press, 1500);
  }, 250);
})();
