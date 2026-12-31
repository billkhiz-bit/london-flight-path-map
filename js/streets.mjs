/**
 * The full map's streets: Ordnance Survey's open data as small pictures from our own site, with place and station names
 * as text (Bill's yes, 2026-12-31: main roads, rail, parks and water zoomed out, every street zoomed in). The pictures,
 * and which name shows from which level, are made by scripts/build_streets.py; this file only places them.
 *
 * The map works without it: a city the index does not name (New York, the Bay Area), a file that does not load, no
 * network, or the phone app, whose bundle holds no pictures, all leave the council outlines as they were. Nothing here
 * sends where a visitor looks to anyone else: every request is to this site.
 */

const NS = 'http://www.w3.org/2000/svg';
const DEG = 180 / Math.PI;

/** How close the map may go with streets: the projection's scale times the zoom, about 3 m a pixel in England. */
export const CLOSEST = 1.25e6;

/** A name's size on screen by its rank: a city, a large place, a smaller one, a neighbourhood, a station. */
export const STREET_NAME_PX = [14, 13, 12, 11.5, 11.5];

const latOf = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** z))) * DEG;

/** The level whose squares are nearest their own size when the whole world would be `worldPx` wide on screen. */
export function levelFor(worldPx, levels) {
  const all = levels.map(Number).sort((a, b) => a - b);
  return Math.min(Math.max(Math.round(Math.log2(worldPx / 256)), all[0]), all[all.length - 1]);
}

/** The squares that exist among columns x0..x1 and rows y0..y1; `rows` as index.json writes them: [y, from, to, ...]. */
export function squaresIn(rows, x0, y0, x1, y1) {
  const out = [];
  for (const [y, ...runs] of rows) {
    if (y < y0 || y > y1) continue;
    for (let i = 0; i < runs.length; i += 2) {
      for (let x = Math.max(runs[i], x0); x <= Math.min(runs[i + 1], x1); x++) out.push([x, y]);
    }
  }
  return out;
}

/**
 * Which names to draw: in view, due at this level, and clear of what the map already says there (boxes on screen) and of
 * each other: the levels were spaced for their own scale, and a sideways phone shows the farthest one smaller still.
 */
export function namesToDraw(names, level, toScreen, w, h, taken) {
  const out = [];
  const boxes = [...taken];
  for (const [name, lon, lat, first, size] of names) {
    if (first > level) continue;
    const [x, y] = toScreen(lon, lat);
    if (x < -40 || x > w + 40 || y < -20 || y > h + 20) continue;
    const px = STREET_NAME_PX[size];
    const half = name.length * px * 0.29 + 3;
    const box = { left: x - half, right: x + half, top: y - px, bottom: y + 5 };
    if (boxes.some((b) => box.left < b.right && box.right > b.left && box.top < b.bottom && box.bottom > b.top)) continue;
    boxes.push(box);
    out.push({ name, lon, lat, size });
  }
  return out;
}

/** A ring of covered.json: its first point, then each move from the last, in steps of 0.00001 degrees (build_streets.py). */
export function unpack(ring) {
  const out = [];
  let [x, y] = [0, 0];
  for (let i = 0; i < ring.length; i += 2) {
    x += ring[i];
    y += ring[i + 1];
    out.push([x / 1e5, y / 1e5]);
  }
  return out;
}

/** Whether a place lies inside any of the rings: covered.json has no holes, so one is enough. */
export function insideAny(rings, lon, lat) {
  return rings.some((ring) => {
    let inside = false;
    for (let i = 1; i < ring.length; i++) {
      const [ax, ay] = ring[i - 1];
      const [bx, by] = ring[i];
      if (ay > lat !== by > lat && lon < ((bx - ax) * (lat - ay)) / (by - ay) + ax) inside = !inside;
    }
    return inside;
  });
}

async function json(url, init) {
  try {
    const r = await fetch(url, init);
    return r.ok ? await r.json() : null;
  } catch {
    return null; // offline, or a page answered where a file should be
  }
}

/**
 * `map.now()` gives what is on screen: { city, g, project, scale, k, x, y, w, h, taken() } or null before the first draw;
 * `map.shown(on)` hears when the first picture is up, and when a city has none; `map.edged(on)` when what we cover is drawn.
 */
export function createStreets(map) {
  let index = null; // the promise of index.json; dropped on failure, so the next movement asks again
  const lists = new Map(); // names files by address
  let turn = 0;
  let on = false;
  let ours = null; // what we cover, as rings, once it is on the map

  const tell = (now) => {
    if (on === now) return;
    on = now;
    map.shown(now);
  };

  function clear(g) {
    const mine = '.layer-streets, .layer-street-names, .layer-uncovered, .layer-coverage';
    g.querySelectorAll(':scope > *').forEach((el) => el.matches(mine) && el.remove());
    ours = null;
    map.edged(false);
    tell(false);
  }

  /** A finer or coarser level goes over the last one, which stays until every new square has come or failed. */
  function settle(layer, group) {
    if (layer.lastElementChild !== group || group.querySelector('image:not([data-done])')) return;
    if (group.querySelector('image')) while (layer.firstElementChild !== group) layer.firstElementChild.remove();
  }

  function drawSquares(idx, at, level) {
    let layer = at.g.querySelector(':scope > .layer-streets');
    if (!layer) {
      layer = document.createElementNS(NS, 'g');
      layer.setAttribute('class', 'layer-streets');
      layer.setAttribute('aria-hidden', 'true');
      at.g.prepend(layer); // under everything: the pictures are solid
    }
    // Squares are placed in the map's units, so one drawn before the map was fitted again lies on other ground now.
    const fit = [at.project([-180, 0]), at.project([0, 0])].join();
    if (layer.dataset.fit !== fit) layer.replaceChildren();
    layer.dataset.fit = fit;
    let group = layer.querySelector(`:scope > [data-level="${level}"]`);
    if (!group) {
      group = document.createElementNS(NS, 'g');
      group.dataset.level = level;
    }
    if (layer.lastElementChild !== group) layer.append(group);

    const side = (level) => 2 ** level;
    const [ox, oy] = at.project([-180, latOf(0, level)]); // the grid's own corner, in the map's units
    const unit = (at.project([0, 0])[0] - ox) / (side(level) / 2);
    const col = (px) => ((px - at.x) / at.k - ox) / unit;
    const row = (px) => ((px - at.y) / at.k - oy) / unit;
    // A little past each edge, so a short drag finds its streets there; the first time, only once what is on screen has begun.
    const mx = on ? at.w * 0.2 : 0;
    const my = on ? at.h * 0.2 : 0;
    const want = squaresIn(
      idx.levels[level],
      Math.floor(col(-mx)),
      Math.floor(row(-my)),
      Math.floor(col(at.w + mx)),
      Math.floor(row(at.h + my))
    );
    const wanted = new Set(want.map(([x, y]) => `${x}/${y}`));
    for (const img of [...group.children]) if (!wanted.has(img.dataset.square)) img.remove();
    const held = new Set([...group.children].map((img) => img.dataset.square));
    const over = idx.bleed / idx.tile;
    for (const [x, y] of want) {
      const key = `${x}/${y}`;
      if (held.has(key)) continue;
      const img = document.createElementNS(NS, 'image');
      const size = unit * (1 + 2 * over);
      const place = { x: ox + (x - over) * unit, y: oy + (y - over) * unit, width: size, height: size };
      for (const [k, v] of Object.entries(place)) img.setAttribute(k, v);
      img.setAttribute('preserveAspectRatio', 'none');
      img.dataset.square = key;
      img.addEventListener('load', () => {
        img.dataset.done = 'yes';
        if (img.isConnected && !on) {
          tell(true);
          paint(); // the names wait for a picture to stand on
        }
        settle(layer, group);
      });
      img.addEventListener('error', () => {
        const asked = img.isConnected; // not one already dropped for a newer view
        img.remove();
        settle(layer, group);
        // The last of them failed and none is up: the outlines come back, and the next movement asks again.
        if (asked && !layer.querySelector('image')) clear(at.g);
      });
      img.setAttribute('href', `/streets/${idx.folder}/${level}/${key}.webp`);
      group.append(img);
    }
    settle(layer, group);
  }

  /** One of the edition's own files, held once it has come. */
  function file(idx, name, read = (x) => x) {
    const url = `/streets/${idx.folder}/${name}.json`;
    if (!lists.has(url)) {
      const asked = json(url).then((found) => {
        if (!found) lists.delete(url); // asked again at the next move
        return found && read(found);
      });
      lists.set(url, asked);
    }
    return lists.get(url);
  }

  /**
   * What we cover and what we don't (Bill's pick C, 2026-12-31): the streets outside our councils step back, and one line
   * runs round the councils of every city, the neighbours' too. The veil lies on the streets and UNDER the noise colours:
   * DEFRA maps the noise past our councils as well, and a paler colour there would read as a quieter one.
   */
  function drawCoverage(at, rings) {
    const fit = [at.project([-180, 0]), at.project([0, 0])].join();
    let edge = at.g.querySelector(':scope > .layer-coverage');
    if (edge?.dataset.fit !== fit) {
      at.g.querySelectorAll(':scope > .layer-uncovered, :scope > .layer-coverage').forEach((el) => el.remove());
      const lines = rings.map((ring) => `M${ring.map((p) => at.project(p).map((v) => v.toFixed(3))).join('L')}Z`);
      const layer = (name, ...shapes) => {
        const group = document.createElementNS(NS, 'g');
        group.setAttribute('class', name);
        group.setAttribute('aria-hidden', 'true');
        for (const d of shapes) group.appendChild(document.createElementNS(NS, 'path')).setAttribute('d', d);
        return group;
      };
      const far = 1e5; // past any view: the councils are holes in one large sheet
      const veil = layer('layer-uncovered', `M${-far},${-far}H${far}V${far}H${-far}Z${lines.join('')}`);
      // A pale line under the dark one. One path a ring, so a browser leaves out the cities off the screen: as one long
      // path, a slowed phone took two to three times as long over each frame of a street-level view.
      edge = layer('layer-coverage', ...lines, ...lines);
      [...edge.children].slice(lines.length).forEach((path) => path.setAttribute('class', 'is-line'));
      edge.dataset.fit = fit;
      at.g.querySelector(':scope > .layer-streets').after(veil);
    }
    // Over the noise colours, under the flight paths: placed again if the city's own layers came after it.
    const above = at.g.querySelector(':scope > :is(.layer-paths, .layer-selection, .layer-airports, .layer-labels, .postcode-pin)');
    if (!edge.isConnected || edge.nextElementSibling !== above) at.g.insertBefore(edge, above);
    ours = rings;
    map.edged(true);
  }

  function drawNames(at, level, names) {
    at.g.querySelector(':scope > .layer-street-names')?.remove();
    const layer = document.createElementNS(NS, 'g');
    layer.setAttribute('class', 'layer-street-names');
    layer.setAttribute('aria-hidden', 'true');
    const screen = (lon, lat) => {
      const [x, y] = at.project([lon, lat]);
      return [x * at.k + at.x, y * at.k + at.y];
    };
    for (const { name, lon, lat, size } of namesToDraw(names, level, screen, at.w, at.h, at.taken())) {
      const t = document.createElementNS(NS, 'text');
      const [x, y] = at.project([lon, lat]);
      t.textContent = name;
      t.dataset.at = `${x},${y}`;
      t.dataset.size = size;
      if (ours && !insideAny(ours, lon, lat)) t.setAttribute('class', 'is-outside');
      t.style.fontSize = `${STREET_NAME_PX[size]}px`;
      layer.append(t);
    }
    // Over the fills and the flight paths, under what names a place itself: the picked council, airports, labels, the pin.
    const above = ':scope > :is(.layer-selection, .layer-airports, .layer-labels, .postcode-pin)';
    at.g.insertBefore(layer, at.g.querySelector(above));
    hold(at.k);
  }

  /** Names keep one size on screen whatever the zoom: called on every movement, so it only sets transforms. */
  function hold(k) {
    const at = map.now();
    at?.g.querySelectorAll(':scope > .layer-street-names > text').forEach((t) => {
      const [x, y] = t.dataset.at.split(',');
      t.setAttribute('transform', `translate(${x},${y}) scale(${1 / k})`);
    });
  }

  async function paint() {
    const mine = ++turn;
    index ??= json('/streets/index.json', { cache: 'no-cache' }).then((idx) => {
      if (!idx) index = null;
      return idx;
    });
    const idx = await index;
    let at = map.now();
    if (mine !== turn || !at) return;
    if (!idx?.levels || !idx.cities.includes(at.city)) {
      clear(at.g);
      return;
    }
    const level = levelFor(at.scale * at.k * 2 * Math.PI, Object.keys(idx.levels));
    drawSquares(idx, at, level);
    const [rings, ...names] = await Promise.all([
      file(idx, 'covered', (all) => all.map(unpack)),
      file(idx, `names/${at.city}`),
      level >= idx.near ? file(idx, `names/${at.city}-near`) : [],
    ]);
    const { city } = at;
    at = map.now();
    // A city chosen meanwhile empties the map before it draws its own, and asks for its own streets then.
    if (mine !== turn || at?.city !== city || !at.g.querySelector(':scope > .layer-streets')) return;
    if (on && rings) drawCoverage(at, rings);
    drawNames(at, level, on ? names.flatMap((n) => n || []) : []);
  }

  /** Whether we cover a place: null while that is not on the map, so nobody is told no by a file that did not come. */
  const covers = (lon, lat) => ours && insideAny(ours, lon, lat);

  return { paint, hold, covers };
}
