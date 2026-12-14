#!/usr/bin/env node
// Assembles the Capacitor `www/` directory from the parent Underflight
// web project. Run via `npm run build:web` before `npx cap sync`.
//
// We deliberately don't symlink — Capacitor's WebView treats `www/` as
// a self-contained bundle, and symlinks confuse Codemagic's cloud
// build environment.
//
// Files copied:
//   ../index.html       → www/index.html       (main app shell)
//   ../manifest.webmanifest → www/manifest.webmanifest
//   ../sw.js            → www/sw.js            (service worker)
//   ../favicon.ico      → www/favicon.ico      (the page names it)
//   ../fonts/*          → www/fonts/*          (the page's fonts, on the site since
//                                               2026-08-05; missing from the app until
//                                               2026-12-14, tests/test_app_bundle.py)
//   ../icons/*          → www/icons/*
//   ../js/*             → www/js/*             (api-base.js, future shared JS)
//   ../prototype/*      → www/prototype/*      (3D radar, kept in scope)
//   ../data/<derived set> → www/data/          (see REQUIRED_DATA below: the
//                                               union of every /data/ file
//                                               sw.js precaches and index.html
//                                               fetches, derived not listed)
//
// Files NOT copied: backend/, score-demo/, node_modules/, tests/,
// docs (README, METHODOLOGY, etc.) — none of these belong inside the
// shipped app bundle.

import { mkdir, copyFile, readdir, stat, rm, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..', '..');
// COPY_WEB_OUT builds the bundle somewhere else (tests/test_app_bundle.py). That folder must not exist yet: this
// script empties its output first, and a folder named from outside is never one it may empty.
const OUT = process.env.COPY_WEB_OUT;
const WWW = OUT ? resolve(OUT) : resolve(__dirname, '..', 'www');
if (OUT && existsSync(WWW)) {
  console.error(`  FATAL: COPY_WEB_OUT ${WWW} already exists; name a new folder.`);
  process.exit(1);
}

async function copyDir(src, dst, filter = () => true) {
  await mkdir(dst, { recursive: true });
  const entries = await readdir(src, { withFileTypes: true });
  for (const e of entries) {
    const s = join(src, e.name);
    const d = join(dst, e.name);
    if (!filter(e.name)) continue;
    if (e.isDirectory()) {
      await copyDir(s, d, filter);
    } else if (e.isFile()) {
      await copyFile(s, d);
    }
  }
}

async function main() {
  // Clean www/ each run so deletes in the source propagate (otherwise
  // a renamed/removed file would linger in the bundle forever).
  if (existsSync(WWW)) {
    await rm(WWW, { recursive: true, force: true });
  }
  await mkdir(WWW, { recursive: true });

  // Top-level shell files.
  for (const f of ['index.html', 'manifest.webmanifest', 'sw.js', 'favicon.ico']) {
    const src = join(ROOT, f);
    if (existsSync(src)) {
      await copyFile(src, join(WWW, f));
      console.log(`  copy ${f}`);
    } else {
      // Fatal, not a warning. A bundle without index.html or sw.js is not a
      // degraded app, it is a broken one, and a warning in a build log is not
      // a control.
      console.error(`  FATAL: missing required shell file ${f}`);
      process.exit(1);
    }
  }

  // The fonts: index.html links /fonts/fonts.css and sw.js precaches it with its woff2 files. Required, like the
  // shell files: without them the app's text falls back to the phone's plain fonts, which no log would show.
  if (!existsSync(join(ROOT, 'fonts', 'fonts.css'))) {
    console.error('  FATAL: missing fonts/fonts.css');
    process.exit(1);
  }
  await copyDir(join(ROOT, 'fonts'), join(WWW, 'fonts'));
  console.log('  copy fonts/');

  // Asset directories.
  if (existsSync(join(ROOT, 'icons'))) {
    await copyDir(join(ROOT, 'icons'), join(WWW, 'icons'));
    console.log('  copy icons/');
  }
  if (existsSync(join(ROOT, 'js'))) {
    await copyDir(join(ROOT, 'js'), join(WWW, 'js'));
    console.log('  copy js/');
  }
  if (existsSync(join(ROOT, 'prototype'))) {
    await copyDir(join(ROOT, 'prototype'), join(WWW, 'prototype'));
    console.log('  copy prototype/');
  }

  // data/ is an ALLOW-LIST, not an extension filter, and a missing entry is
  // fatal.
  //
  // This was `(n) => n.endsWith('.png')`, written when data/ held nothing but
  // the DEFRA noise tile and the point was to skip the 769 MB NSPL CSV. It still
  // skipped the CSV, and it also silently skipped every JSON file added later:
  // borough-extra.json (crime, schools, transport, healthcare) and both borough
  // boundary files. Capacitor declares no remote server URL, so index.html's
  // fetch of /data/borough-extra.json resolved INSIDE the bundle, 404'd, and was
  // caught into an empty object the code called "non-fatal" - leaving every
  // borough scoring liveability at a flat default in the shipped app, with a
  // console.warn nobody reads on a phone as the only signal.
  //
  // An extension filter fails open: add a file, get no error, ship without it.
  // An allow-list fails closed, and this build now exits non-zero rather than
  // producing a bundle that looks fine and scores wrong.
  // DERIVED, NOT LISTED. This was a hand-written list of four files, frozen on
  // 3 August while the site grew to eleven cities - audit F41. A Capacitor build
  // therefore shipped London and New York geometry and nothing else, and the
  // damage was worse than nine missing outlines: sw.js precaches ELEVEN borough
  // files via cache.addAll(), which is ATOMIC, so the service worker would have
  // failed to install at all in the native app.
  //
  // A second list of the same facts goes stale the moment the first one moves.
  // So the requirement is now read from the two places that already declare
  // what the app loads - sw.js's SHELL_ASSETS and index.html's own fetches -
  // and their union is what must be copied. Add a city, and this follows.
  const dataRefs = new Set();
  for (const file of ['sw.js', 'index.html']) {
    const text = await readFile(join(ROOT, file), 'utf8');
    for (const m of text.matchAll(/['"`]\/?data\/([A-Za-z0-9._-]+)['"`]/g)) {
      dataRefs.add(m[1]);
    }
  }
  const REQUIRED_DATA = [...dataRefs].sort();

  // A REGEX THAT MATCHES NOTHING MUST NOT PRODUCE AN EMPTY REQUIREMENT. If the
  // quoting in sw.js or index.html ever changes, the set silently empties and
  // this build would copy no data at all while reporting success - the exact
  // "gate that compares nothing" this repo has shipped five times. Eleven
  // cities plus borough-extra is already sixteen, so ten is a floor no healthy
  // tree can fall below.
  if (REQUIRED_DATA.length < 10) {
    console.error(
      `
  FATAL: only ${REQUIRED_DATA.length} data reference(s) found in sw.js and index.html.
  That is a parsing failure, not a small app. Refusing to build.`
    );
    process.exit(1);
  }
  console.log(`  data/ requirement derived from sw.js + index.html: ${REQUIRED_DATA.length} files`);
  const missingData = [];
  await mkdir(join(WWW, 'data'), { recursive: true });
  for (const f of REQUIRED_DATA) {
    const src = join(ROOT, 'data', f);
    if (existsSync(src)) {
      await copyFile(src, join(WWW, 'data', f));
      console.log(`  copy data/${f}`);
    } else {
      missingData.push(f);
    }
  }
  if (missingData.length) {
    console.error(
      `
  FATAL: data/ is missing ${missingData.length} required file(s): ${missingData.join(', ')}`
    );
    console.error('  The app would ship scoring liveability at a flat default. Refusing to build.');
    process.exit(1);
  }

  console.log(`done → ${WWW}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
