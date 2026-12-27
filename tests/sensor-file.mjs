// The Breathe London file as a test serves it: the real rows, in a window the site still shows.
//
// WHY THIS EXISTS. The site hides a sensor file whose window ended more than SENSOR_STALE_DAYS ago, and two tests expected
// Kew's and Battersea's sensors with no such rule: from 15 January 2027 both would have gone red by themselves, on a day
// nobody had touched anything (audit M-1, 2026-12-26). Expecting nothing once the file is old would have been green and
// have left the sensors untested until the next file. So an old file is served with its window moved to yesterday, and
// what is drawn stays under test every day. The rule itself is held on made-up rows (tests/front-page.mjs, the 45th and
// 46th day), and an old file is reported by scripts/check_data_freshness.py, whose job that is.
import { SENSOR_STALE_DAYS } from '../js/street_report.mjs';

const DAY = 86400000;

/** Whether the site shows nothing from this file today: the rule's one holder is js/street_report.mjs. */
export const isPastItsWindow = (file, now = Date.now()) =>
  Math.floor((now - Date.parse(`${file.window.to}T00:00:00Z`)) / DAY) > SENSOR_STALE_DAYS;

/** The file's text as it is, or, once the site would hide it, the same rows in a window that ended yesterday. */
export function shownSensors(text, now = Date.now()) {
  const file = JSON.parse(text);
  if (!isPastItsWindow(file, now)) return String(text);
  return JSON.stringify({ ...file, window: { ...file.window, to: new Date(now - DAY).toISOString().slice(0, 10) } });
}
