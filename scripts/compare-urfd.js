// Compare both decisions on the exact same decoded frames and landmark samples.
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { withApp } from './browser.js';
import { prepareRGB } from './urfd-input.js';
import { traceBundle } from './trace-bundle.js';
const first = Number(process.argv[2] ?? 16),
  last = Number(process.argv[3] ?? 30);
if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 || first > last || last > 30)
  throw Error('Expected 1–30');
const temp = await mkdtemp(join(tmpdir(), 'sv-pairs-'));
const rows = [];
try {
  await withApp(async ({ page, load }) => {
    await page.addScriptTag({ content: await traceBundle() });
    for (const group of ['fall', 'adl']) {
      for (let k = first; k <= last; k++) {
        const id = group + '-' + String(k).padStart(2, '0');
        await load(prepareRGB('data/urfd', temp, id));
        const trace = await page.evaluate(() => window.SafeVisionTrace.inspect(5));
        const label = (flag) => (group === 'fall' ? (flag ? 'TP' : 'FN') : flag ? 'FP' : 'TN');
        const before = label(trace.rows.some((r) => r.baseline));
        const after = label(trace.rows.some((r) => r.confirmed));
        rows.push({ id, before, after, review: trace.rows.some((row) => row.reviewV02) });
        console.log(id, before, after);
      }
    }
  });
  for (const version of ['before', 'after']) {
    console.log(
      version,
      Object.fromEntries(
        ['TP', 'FN', 'FP', 'TN'].map((key) => [key, rows.filter((r) => r[version] === key).length]),
      ),
    );
  }
  console.log(
    'Inconclusive at end',
    rows.filter((r) => r.review).map((r) => r.id),
  );
  await mkdir('runs', { recursive: true });
  await writeFile('runs/compare-' + first + '-' + last + '.json', JSON.stringify(rows, null, 2));
} finally {
  await rm(temp, { recursive: true, force: true });
}
