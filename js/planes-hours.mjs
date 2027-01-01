/**
 * "When are you viewing?": how many planes usually pass over a postcode in the hour somebody picks (Bill's yes,
 * 2026-12-31; mock-up claude.ai/artifact/J6y9VqTx3QEkGztYdmqmRh, pick B). One module for the front page's answer and the
 * full map's planes tile, so the two can never word an hour differently.
 *
 * THE FIGURES come only from data/planes-hours/ (scripts/build_planes_hours.py), whose hours add up to the day figures
 * beside them. AN AVERAGE ACROSS BOTH HALVES OF THE DAY IS NEVER SHOWN: at Heathrow the landing runway changes at 3pm, so
 * a place under one of them has about 37 an hour or almost none, never the 16 between them. The builder parts those
 * days; this module keeps each part a row of its own, with its number of days.
 *
 * Pure but for bindHours(): text in, text out. Nothing picked here is sent, stored or put in the address.
 */
import { AIRPORT_NAME } from './flight_geometry.mjs';
import { esc } from './street_report.mjs';

/** The hour a page opens on: a likely one for a viewing. The visitor's own pick stands for the rest of the visit. */
export const OPENS_ON = 11;
let picked = OPENS_ON;

/** "11am", "noon", "3pm" for an hour of the day; 24 is midnight. */
export const clock = (h) => (h === 12 ? 'noon' : h % 24 === 0 ? 'midnight' : `${h % 12}${h < 12 ? 'am' : 'pm'}`);
/** A figure in a sentence: under half a plane an hour is "almost none"; on a cone's edge it is the most, so "up to". */
export const about = (n, edge = false) => (n < 1 ? 'almost none' : `${edge ? 'up to' : 'about'} ${n}`);

const count = (v) => Number.isInteger(v) && v >= 0;
const SIDES = ['', 'before', 'after'];
/** A row the file holds, whole and made of counts, or it is not shown: these figures go into markup. */
const sound = (r, n) => Array.isArray(r) && count(r[0]) && r[0] > 0 && Array.isArray(r[1]) && r[1].length === n && r[1].every(count)
  && count(r[2]) && SIDES.includes(r[3]);

/** data/planes/ showing an airport this many a day or more is what puts it in the hours files (BUSY_FROM in
 *  scripts/build_planes_hours.py, which tests/test_build_planes_hours.py holds this to). */
const LISTED_FROM = 20;
/** How many airports of a planesModel() the hours files will hold: the front page keeps room for them while they come. */
export const hoursDue = (model) => (model?.airports || []).filter((a) => a.rows.some((r) => [].concat(r.value).some((v) => v >= LISTED_FROM))).length;
/** A parted way's days on neither side are drawn from this many up: the three odd days of a year are not a pattern. */
const ODD_DAYS = 10;

const WAYS = [['westerly', 'Flying west', 'flying west'], ['easterly', 'Flying east', 'flying east']];

/**
 * What a postcode can be told by the hour, or null where its files hold nothing for it (say nothing: never an empty
 * picker). `file` is its district's data/planes-hours/ file, `index` that folder's index.json, `model` the page's own
 * planesModel(), which decides which airports are shown and how often each flies each way.
 */
export function hoursModel(file, index, model, names = AIRPORT_NAME) {
  if (!file?.airports || ![index?.first, index?.last, index?.switch].every(Number.isInteger) || !model?.airports?.length) return null;
  const hours = Array.from({ length: index.last - index.first + 1 }, (_, i) => index.first + i);
  const airports = model.airports.map((a) => {
    const held = file.airports[a.code];
    const cell = held?.cells?.[held.postcodes?.[model.postcode]];
    if (!cell) return null;
    const rows = WAYS.flatMap(([kind, label, words]) => {
      // All of a way's rows or none: one dropped alone would leave the others claiming every day.
      const found = Array.isArray(cell[kind]) && cell[kind].every((r) => sound(r, hours.length)) ? cell[kind] : [];
      const of = found.reduce((n, r) => n + r[0], 0);
      const edge = Array.isArray(cell.edge) && cell.edge.includes(kind);
      const drawn = found.some((r) => r[3]) ? found.filter((r) => r[3] || r[0] >= ODD_DAYS) : found;
      return drawn.map(([days, by, night, side]) => ({ kind, label, words, days, of, by, night, side, edge }));
    });
    if (!rows.length) return null;
    const sharePct = Object.fromEntries(a.rows.map((r) => [r.kind, r.sharePct]));
    return { code: a.code, name: names[a.code] || a.name || a.code, rows, sharePct };
  }).filter(Boolean);
  return airports.length ? { postcode: model.postcode, hours, switchAt: index.switch, airports } : null;
}

/** The rows of the way an airport flies on most days, of those it has. */
const mainWay = (a) => {
  const kinds = [...new Set(a.rows.map((r) => r.kind))].sort((x, y) => (a.sharePct[y] ?? 0) - (a.sharePct[x] ?? 0));
  const busy = kinds.find((k) => a.rows.some((r) => r.kind === k && Math.max(...r.by) >= 1)) ?? kinds[0];
  return a.rows.filter((r) => r.kind === busy);
};
/** The way of flying whose days part at the switch, or null: the full map's tile says so beside its figure. */
export const partedWay = (a) => mainWay(a).find((r) => r.side)?.kind ?? null;
const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** One line on the shape of the day, always about one way of flying, and named so. */
export function hoursHeadline(a, m) {
  const rows = mainWay(a);
  if (rows.some((r) => r.side === 'before')) return `${upper(rows[0].words)}, most planes come before ${clock(m.switchAt)} on some days and after it on others.`;
  const r = rows[0];
  const day = r.by.reduce((n, v) => n + v, 0);
  if (r.night > day) return `${upper(r.words)}, most of them pass at night, between ${clock(m.hours.at(-1) + 1)} and ${clock(m.hours[0])}.`;
  if (day < 1) return `${upper(r.words)}, almost none pass between ${clock(m.hours[0])} and ${clock(m.hours.at(-1) + 1)}.`;
  const top = m.hours[r.by.indexOf(Math.max(...r.by))];
  return `${upper(r.words)}, the busiest hour is ${clock(top)} to ${clock(top + 1)}.`;
}

/** The answer for one hour: each way of flying, its days apart where they part. */
export function hoursSay(a, m, hour) {
  const i = m.hours.indexOf(hour);
  const parts = WAYS.map(([kind, , words]) => {
    const rows = a.rows.filter((r) => r.kind === kind && (r.side || !a.rows.some((x) => x.kind === kind && x.side)));
    if (!rows.length) return null;
    const figures = [...rows].sort((x, y) => y.by[i] - x.by[i]).map((r) => about(r.by[i], r.edge));
    if (figures.length === 1 || figures.every((f) => f === figures[0])) return `${words}, ${figures[0]}`;
    return `${words}, ${figures[0]} on some days and ${figures.at(-1)} on others`;
  }).filter(Boolean);
  return `Between ${clock(hour)} and ${clock(hour + 1)}: ${parts.join('; ')}.`;
}

// 3:1 and more on either page's paper, and 3:1 from each other (WCAG 1.4.11): the planes layer's own browns, one step off.
const BAR = '#b8754c';
const PICKED = '#662809';
/** The end of a row's scale: the busiest hour of any row, and never so low that one plane fills it. */
const topOf = (a) => Math.max(10, ...a.rows.flatMap((r) => r.by));

/**
 * The hours as bars, SVG text (every name escaped): a row for each pattern, one scale, the picked hour dark with its
 * figure over it, so the pick is never told by colour alone. A row's label says how many of its days it covers.
 */
export function hoursChart(a, m, hour) {
  const W = 352, L = 116, plotH = 34, rowH = 58, top = 4;
  const n = m.hours.length;
  const step = (W - L) / n;
  const max = topOf(a);
  const pick = m.hours.indexOf(hour);
  const ink = 'fill:var(--air-ink, #141414)';
  const ink3 = 'fill:var(--air-ink-3, #636363)';
  const body = a.rows.map((r, k) => {
    const base = top + k * rowH + rowH - 6;
    const said = r.days === r.of ? `all ${r.of} days` : `${r.days} of ${r.of} days`;
    const bars = r.by.map((v, i) => {
      const h = v > 0 ? Math.max(1.5, (v / max) * plotH) : 0;
      return h ? `<rect data-hour="${m.hours[i]}" data-planes="${v}" x="${(L + i * step + 1).toFixed(2)}" y="${(base - h).toFixed(2)}" width="${(step - 2).toFixed(2)}" height="${h.toFixed(2)}" rx="1.5"${i === pick ? ' class="is-pick"' : ''} fill="${i === pick ? PICKED : BAR}"/>` : '';
    }).join('');
    const v = r.by[pick];
    const cx = L + pick * step + step / 2;
    const figure = v < 1 ? 'almost none' : `${r.edge ? 'up to ' : ''}${v}`;
    // Near either end the figure is drawn inward, or its words run off the picture or under the row's name.
    const anchor = cx < L + 34 ? 'start' : cx > W - 34 ? 'end' : 'middle';
    const at = anchor === 'start' ? L : anchor === 'end' ? W : cx;
    return `<g data-way="${r.kind}" data-side="${esc(r.side)}" data-picked="${v}"><text x="0" y="${base - 17}" font-size="11.5" font-weight="600" style="${ink}">${esc(r.label)}</text>`
      + `<text x="0" y="${base - 4}" font-size="10" style="${ink3}">${esc(said)}</text>${bars}`
      + `<line x1="${L}" x2="${W}" y1="${base}" y2="${base}" stroke-width="1" style="stroke:var(--air-ink-3, #636363)"/>`
      + `<text data-figure="1" x="${at.toFixed(2)}" y="${(base - Math.max(1.5, (v / max) * plotH) - 4).toFixed(2)}" font-size="11" font-weight="700" text-anchor="${anchor}" style="${ink}">${esc(figure)}</text></g>`;
  }).join('');
  const axisY = top + a.rows.length * rowH + 8;
  const ticks = [m.hours[0], 12, m.switchAt, 19, m.hours.at(-1) + 1].filter((h, i, all) => Number.isInteger(h) && all.indexOf(h) === i);
  const aria = `${a.name} planes overhead between ${clock(hour)} and ${clock(hour + 1)}: `
    + a.rows.map((r) => `${r.label}, ${r.days} of ${r.of} days, ${about(r.by[pick], r.edge)}`).join('; ') + '.';
  return `<svg viewBox="0 0 ${W} ${axisY + 6}" width="100%" role="img" aria-label="${esc(aria)}" data-hours-chart="${esc(a.code)}">${body}`
    + ticks.map((h, i) => `<text x="${(L + (h - m.hours[0]) * step).toFixed(2)}" y="${axisY}" font-size="9.5" text-anchor="${i === 0 ? 'start' : i === ticks.length - 1 ? 'end' : 'middle'}" style="${ink3}">${clock(h)}</text>`).join('')
    + '</svg>';
}

/** What the rows leave out, in words: the days that flew both ways, and the night where it is not quiet. */
export function hoursNotes(a, m) {
  const out = [];
  const most = a.rows.reduce((x, r) => (r.night > x.night ? r : x));
  if (most.night >= 5) out.push(`Overnight, ${clock(m.hours.at(-1) + 1)} to ${clock(m.hours[0])}: ${about(most.night, most.edge)} in all, ${most.words}.`);
  if (a.sharePct.mixed >= 1) out.push(`On the ${a.sharePct.mixed}% of days ${a.name} flew both ways, expect some of each.`);
  return out;
}

const options = (m, hour) => m.hours.map((h) => `<option value="${h}"${h === hour ? ' selected' : ''}>${clock(h)}</option>`).join('');

/**
 * One airport's block as HTML. `id` keeps its label's target its own where a page draws several. The hour's sentence is a
 * polite live region: a new pick is read out, and nothing else on the page is.
 */
export function hoursHtml(a, m, { id = `hours-${a.code}`, named = false, hour = picked } = {}) {
  const at = m.hours.includes(hour) ? hour : OPENS_ON;
  return `<div class="hours" data-hours="${esc(a.code)}"><p class="hours-h">${named ? `${esc(a.name)}: ` : ''}${esc(hoursHeadline(a, m))}</p>`
    + `<div class="hours-pick"><label for="${esc(id)}">Viewing at</label><select id="${esc(id)}" class="hours-at">${options(m, at)}</select></div>`
    + `<p class="hours-say" aria-live="polite">${esc(hoursSay(a, m, at))}</p><div class="hours-chart">${hoursChart(a, m, at)}</div>`
    + `${hoursNotes(a, m).map((s) => `<p class="hours-note">${esc(s)}</p>`).join('')}</div>`;
}

/**
 * Make the pickers under `root` work: one hour for them all, so two airports are never read at two times. `onPick` is
 * told only that a pick was made, never which. Safe to call again on the same root after a redraw.
 */
export function bindHours(root, m, onPick = () => {}) {
  const blocks = [...root.querySelectorAll('.hours[data-hours]')];
  for (const block of blocks) {
    const select = block.querySelector('.hours-at');
    if (!select || select.dataset.bound) continue;
    select.dataset.bound = '1';
    select.addEventListener('change', () => {
      picked = Number(select.value);
      for (const b of root.querySelectorAll('.hours[data-hours]')) {
        const a = m.airports.find((x) => x.code === b.dataset.hours);
        if (!a) continue;
        b.querySelector('.hours-at').value = String(picked);
        b.querySelector('.hours-say').textContent = hoursSay(a, m, picked);
        b.querySelector('.hours-chart').innerHTML = hoursChart(a, m, picked);
      }
      onPick();
    });
  }
}

const files = new Map();
/** A file once per visit; null where there is none or it failed, and a failure is asked again on the next search. */
function ask(path) {
  if (!files.has(path)) {
    files.set(path, fetch(path, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => {
      if (!d) files.delete(path);
      return d;
    }));
  }
  return files.get(path);
}
/** [the postcode's district file, index.json] for hoursModel(); nulls where nothing is held. Never rejects. */
export async function loadHours(postcode) {
  const index = await ask('/data/planes-hours/index.json');
  const district = String(postcode).toUpperCase().trim().split(/\s+/)[0];
  if (!Array.isArray(index?.districts) || !index.districts.includes(district)) return [null, index];
  return [await ask(`/data/planes-hours/${district}.json`), index];
}
