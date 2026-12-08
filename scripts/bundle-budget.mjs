/**
 * Checks the size of what the app loads before its first screen (11.2, D-180): the entry
 * script, the scripts it preloads and the entry style sheet, gzipped, from `dist/`. Run
 * after `npm run build`. Fails when a budget is passed, so a heavy new dependency is a
 * decision, not an accident. Raise a budget only on purpose, and log it in DECISIONS.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

/** Gzipped kilobytes. */
export const BUDGETS = { js: 210, css: 10 };

const dist = new URL('../dist/', import.meta.url).pathname;
const html = await readFile(join(dist, 'index.html'), 'utf8');
const refs = (pattern) =>
  [...html.matchAll(pattern)].map((m) => m[1].replace(/^.*?\/assets\//, 'assets/'));
const scripts = [
  ...refs(/<script[^>]+type="module"[^>]+src="([^"]+)"/g),
  ...refs(/<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"/g),
];
const styles = refs(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g);

const gzipped = async (files) => {
  let total = 0;
  for (const file of files) total += gzipSync(await readFile(join(dist, file))).length;
  return total / 1024;
};
const sizes = { js: await gzipped(scripts), css: await gzipped(styles) };

let failed = false;
for (const kind of /** @type {const} */ (['js', 'css'])) {
  const over = sizes[kind] > BUDGETS[kind];
  failed ||= over;
  console.log(
    `${over ? '✗' : '✓'} first-load ${kind}: ${sizes[kind].toFixed(1)} KB gzipped (budget ${String(BUDGETS[kind])} KB)`,
  );
}
if (failed) {
  console.error(
    'Over the first-load budget (D-180). Load the new code on demand, or raise the budget on purpose.',
  );
  process.exit(1);
}
