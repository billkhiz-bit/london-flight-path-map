/**
 * The viewing-time picker, as words and bars (js/planes-hours.mjs, 2026-12-31). Pure: no browser, no network, made-up
 * rows. Held: two halves of a day are never averaged, and the shape said is the one the rows hold; every hour's sentence
 * and picture carry the rows' own figures; a place, an airport or a row the files do not soundly hold says nothing; an
 * edge says "up to"; the picked hour has its figure on it, never colour alone; nothing from a file reaches the markup raw.
 */
import { about, clock, hoursChart, hoursHeadline, hoursHtml, hoursModel, hoursNotes, hoursSay, OPENS_ON, hoursDue } from '../js/planes-hours.mjs';

let failed = 0;
const ok = (good, what, saw = '') => { if (!good) failed += 1; console.log(`${good ? 'ok  ' : 'FAIL'}  ${what}${good ? '' : `\n      saw: ${saw}`}`); };
const same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what, `${JSON.stringify(a)} not ${JSON.stringify(b)}`);

const INDEX = { first: 6, last: 22, switch: 15 };
const by = (at) => Array.from({ length: 17 }, (_, i) => at[i + 6] ?? 0);
const MORNINGS = by({ 6: 27, 7: 30, 8: 35, 9: 36, 10: 37, 11: 37, 12: 34, 13: 32, 14: 33 });
const EVENINGS = by({ 6: 11, 15: 38, 16: 36, 17: 37, 18: 40, 19: 40, 20: 36, 21: 33, 22: 19 });
const air = (code, name, west, east, mixed) => ({ code, name, rows: [['westerly', west], ['mixed', mixed], ['easterly', east]].map(([kind, sharePct]) => ({ kind, sharePct })) });
const LHR = air('LHR', 'Heathrow', 61, 24, 15);
const LCY = air('LCY', 'London City', 52, 30, 18);
const file = (cells, postcodes = { 'TW9 3PZ': 0 }, code = 'LHR') => ({ district: 'TW9', airports: { [code]: { cells, postcodes } } });
const KEW = { westerly: [[78, MORNINGS, 2, 'before'], [94, EVENINGS, 3, 'after']], easterly: [[69, by({}), 0, '']] };
const model = (f, airports = [LHR], postcode = 'TW9 3PZ', index = INDEX) => hoursModel(f, index, { postcode, airports });

console.log('--- the clock ---');
same([6, 11, 12, 13, 15, 23, 24, 0].map(clock), ['6am', '11am', 'noon', '1pm', '3pm', '11pm', 'midnight', 'midnight'], 'hours are said as people say them');
same([about(0), about(1), about(37), about(37, true), about(0, true)], ['almost none', 'about 1', 'about 37', 'up to 37', 'almost none'], 'a figure in words, and "up to" on an edge');

console.log('--- a place whose days part at 3pm ---');
const m = model(file([KEW]));
const a = m.airports[0];
same([m.hours.length, m.hours[0], m.hours.at(-1), a.rows.length], [17, 6, 22, 3], '6am to 10pm, and three rows');
same(hoursHeadline(a, m), 'Flying west, most planes come before 3pm on some days and after it on others.', 'the shape of the day is said, for the way it is true of');
same(hoursSay(a, m, 11), 'Between 11am and noon: flying west, about 37 on some days and almost none on others; flying east, almost none.', '11am: the two halves apart, busier first');
same(hoursSay(a, m, 19), 'Between 7pm and 8pm: flying west, about 40 on some days and almost none on others; flying east, almost none.', '7pm: the other half');
same(hoursSay(a, m, 6), 'Between 6am and 7am: flying west, about 27 on some days and about 11 on others; flying east, almost none.', '6am: planes on both kinds of day');
for (const h of m.hours) {
  const average = Math.round((78 * MORNINGS[h - 6] + 94 * EVENINGS[h - 6]) / 172);
  const figures = [MORNINGS[h - 6], EVENINGS[h - 6]];
  if (!figures.includes(average)) ok(!new RegExp(`\\b${average}\\b`).test(hoursSay(a, m, h).split(':')[1]), `${clock(h)}: the average of the two halves (${average}) is never said`, hoursSay(a, m, h));
}
const flat = { westerly: [[78, by({ 11: 20 }), 0, 'before'], [94, by({ 11: 20 }), 0, 'after']] };
same(hoursSay(model(file([flat])).airports[0], m, 11), 'Between 11am and noon: flying west, about 20.', 'two rows with one figure are said once');
const odd = { westerly: [[80, MORNINGS, 0, 'before'], [80, EVENINGS, 0, 'after'], [12, by({ 11: 60 }), 0, '']] };
const oddDays = model(file([odd])).airports[0];
ok(!hoursSay(oddDays, m, 11).includes('60') && hoursChart(oddDays, m, 11).includes('12 of 172 days'), 'the few days on neither side are drawn, with their count, and lead no sentence', hoursSay(oddDays, m, 11));

const three = model(file([{ westerly: [[81, MORNINGS, 0, 'before'], [88, EVENINGS, 0, 'after'], [3, by({ 11: 60 }), 0, '']] }])).airports[0];
ok(three.rows.length === 2 && three.rows.every((r) => r.of === 172), 'three odd days in a year are no row of their own, and the others still say how many of ALL the days they are', JSON.stringify(three.rows.map((r) => [r.days, r.of])));
const few = model(file([{ westerly: [[12, by({ 9: 20 }), 0, '']], easterly: [[9, by({ 9: 8 }), 0, '']] }])).airports[0];
same(few.rows.length, 2, 'a way with one pattern keeps its row, however few its days');

console.log('--- one pattern, the night, an edge ---');
const steady = model(file([{ westerly: [[172, by({ 7: 9, 8: 14, 11: 6 }), 4, '']], easterly: [[69, by({ 7: 2 }), 1, '']] }]));
same(hoursHeadline(steady.airports[0], steady), 'Flying west, the busiest hour is 8am to 9am.', 'one row: its busiest hour');
const night = model(file([{ westerly: [[172, by({ 7: 9, 8: 4 }), 38, '']] }]));
same(hoursHeadline(night.airports[0], night), 'Flying west, most of them pass at night, between 11pm and 6am.', 'more by night than by day is what is said first');
ok(hoursNotes(night.airports[0], night)[0] === 'Overnight, 11pm to 6am: about 38 in all, flying west.', 'and the night has its figure', hoursNotes(night.airports[0], night)[0]);
same(hoursNotes(a, m), ['On the 15% of days Heathrow flew both ways, expect some of each.'], 'a quiet night is not mentioned; the days left out are');
const eastOnly = model(file([{ westerly: [[172, by({}), 0, '']], easterly: [[69, by({ 7: 21 }), 0, '']] }]));
same(hoursHeadline(eastOnly.airports[0], eastOnly), 'Flying east, the busiest hour is 7am to 8am.', 'a place with planes one way only is told of that way');
const none = model(file([{ westerly: [[172, by({}), 0, '']] }]));
same(hoursHeadline(none.airports[0], none), 'Flying west, almost none pass between 6am and 11pm.', 'a day with no planes has no busiest hour');
const edge = model(file([{ edge: ['westerly'], ...KEW }]));
ok(hoursSay(edge.airports[0], m, 11).includes('up to 37') && hoursChart(edge.airports[0], m, 11).includes('>up to 37<'), 'on an edge the figure is the most, in the words and on the bar');
const oneWay = model(file([{ edge: ['easterly'], westerly: [[172, by({ 9: 30 }), 0, '']], easterly: [[69, by({ 9: 12 }), 0, '']] }]));
same(hoursSay(oneWay.airports[0], m, 9), 'Between 9am and 10am: flying west, about 30; flying east, up to 12.', 'an edge under one way of flying says "up to" of that way only');

console.log('--- the bars ---');
const svg = hoursChart(a, m, 11);
const bars = [...svg.matchAll(/<rect data-hour="(\d+)" data-planes="(\d+)"[^>]* height="([\d.]+)"[^>]* fill="(#[0-9a-f]+)"/g)].map((x) => ({ h: +x[1], v: +x[2], height: +x[3], fill: x[4] }));
same(bars.filter((b) => b.v >= 1).length, [...MORNINGS, ...EVENINGS].filter((v) => v > 0).length, 'a bar for every hour with planes and none for an hour without');
ok(bars.every((b) => Math.abs(b.height - Math.max(1.5, (b.v / 40) * 34)) < 0.02), 'every bar is its own figure on one scale from zero');
same([...new Set(bars.filter((b) => b.fill === '#662809').map((b) => b.h))], [11], 'only the picked hour is dark');
same([...svg.matchAll(/data-figure="1"[^>]*>([^<]+)</g)].map((x) => x[1]), ['37', 'almost none', 'almost none'], 'each row says the picked hour in figures too');
ok(/aria-label="Heathrow planes overhead between 11am and noon: Flying west, 78 of 172 days, about 37; Flying west, 94 of 172 days, almost none; Flying east, 69 of 69 days, almost none\."/.test(svg), 'the picture says the same to a screen reader', svg.slice(0, 400));
for (const h of m.hours) {
  const at = [...hoursChart(a, m, h).matchAll(/data-figure="1" x="([\d.]+)"[^>]*text-anchor="(\w+)"[^>]*>([^<]+)</g)];
  const out = at.filter(([, x, anchor, t]) => { const w = t.length * 6.2; const left = anchor === 'start' ? +x : anchor === 'end' ? +x - w : +x - w / 2; return left < 114 || left + w > 353; });
  if (out.length) ok(false, `${clock(h)}: a figure runs off the picture or under a row's name`, out.map((o) => o[3]).join());
}

console.log('--- the room a page keeps for them ---');
const dayFigures = (...values) => ({ airports: values.map((v) => ({ rows: v.map((value) => ({ value })) })) });
same([dayFigures([20, 3, '<1']), dayFigures([19, '<1', null]), dayFigures([[4, 21], 0, 2], [320, 1, 9]), { airports: [] }, null].map(hoursDue), [1, 0, 2, 0, 0], 'one block for every airport of 20 a day or more, a range by its top');

console.log('--- what is not held is not said ---');
same(model(file([KEW]), [LHR], 'TW9 3PZ', { first: 6, last: 22 }), null, 'an index with no switch gives no picker, never "before NaNpm"');
same(model(file([KEW], { 'TW9 9ZZ': 0 })), null, 'a postcode the file does not list');
same(model(file([KEW]), [LCY]), null, 'an airport the page does not show');
same(model(null), null, 'no file'); same(hoursModel(file([KEW]), null, { postcode: 'TW9 3PZ', airports: [LHR] }), null, 'no index');
same(hoursModel(file([KEW]), INDEX, null), null, 'no planes answer');
for (const [bad, why] of [[[78, MORNINGS.slice(1), 0, ''], 'an hour short'], [[78, MORNINGS.map((v, i) => (i ? v : null)), 0, ''], 'an hour with no figure'],
  [['78', MORNINGS, 0, ''], 'days as text'], [[0, MORNINGS, 0, ''], 'no days'], [[78, MORNINGS, 0, '"><img src=x onerror=1>'], 'a side it does not know'], [[78, MORNINGS.with(3, '<b>'), 0, ''], 'markup for a figure']]) {
  same(model(file([{ westerly: [bad] }])), null, `a row with ${why} is not shown`);
}
same(model(file([{ westerly: [KEW.westerly[0], [94, EVENINGS.slice(1), 3, 'after']] }])), null, 'one bad row of two takes the other with it: "78 of 78 days" would be untrue');
const two = hoursModel({ airports: { ...file([KEW]).airports, ...file([steadyRow()], { 'TW9 3PZ': 0 }, 'LCY').airports } }, INDEX, { postcode: 'TW9 3PZ', airports: [LHR, LCY] });
function steadyRow() { return { westerly: [[146, by({ 7: 20 }), 0, '']] }; }
same(two.airports.map((x) => x.name), ['Heathrow', 'London City'], 'two airports are two answers, never added');

console.log('--- the block ---');
const html = hoursHtml(a, m, { id: 'q' });
ok(html.includes('<label for="q">Viewing at</label><select id="q"') && (html.match(/<option /g) || []).length === 17 && html.includes(`<option value="${OPENS_ON}" selected>11am</option>`), 'a real select with its label, opening on 11am');
same((html.match(/aria-live="polite"/g) || []).length, 1, 'one sentence is read out on a change, and only that');
ok(!hoursHtml(a, m, { hour: 3 }).includes('undefined') && hoursHtml(a, m, { hour: 3 }).includes('Between 11am and noon'), 'an hour that is not offered opens on 11am');
const odd2 = hoursHtml({ ...a, name: '<i>x</i>', code: '"><i>' }, m, { named: true, id: '"q' });
ok(!/<i>/.test(odd2), 'every name is escaped', odd2.slice(0, 300));

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
