// Puts press.js into a COPY of the built app's web folder, for one step of the simulator check.
// Usage: node add-press.mjs <the copy's web folder> <search|locate|rankings|privacy>
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [web, step] = process.argv.slice(2);
if (!web || !['search', 'locate', 'rankings', 'privacy'].includes(step)) {
  console.error('usage: node add-press.mjs <web folder> <search|locate|rankings|privacy>');
  process.exit(2);
}
const here = dirname(fileURLToPath(import.meta.url));
const page = join(web, 'index.html');
const html = readFileSync(page, 'utf8');
// The page's own closing tag is the last one in the file.
const end = html.lastIndexOf('</body>');
if (end < 0) {
  console.error(`no </body> in ${page}`);
  process.exit(1);
}
writeFileSync(join(web, 'simulator-press.js'), readFileSync(join(here, 'press.js'), 'utf8').replace("'__STEP__'", `'${step}'`));
writeFileSync(page, `${html.slice(0, end)}<script src="/simulator-press.js"></script>\n${html.slice(end)}`);
