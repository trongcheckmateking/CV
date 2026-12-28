import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import { withApp } from './browser.js';
import { prepareRGB } from './urfd-input.js';

const id = process.argv[2] ?? 'fall-13';
const rate = Number(process.argv[3] ?? 5);
if (![3, 5, 8].includes(rate)) throw new Error('Chọn 3, 5 hoặc 8 FPS.');
const dir = await mkdtemp(join(tmpdir(), 'sv-trace-'));
try {
  const rgb = prepareRGB('data/urfd', dir, id);
  const { outputFiles } = await build({
    entryPoints: ['scripts/trace-browser.js'],
    format: 'iife',
    globalName: 'SafeVisionTrace',
    write: false,
    bundle: true,
    target: 'es2022',
  });
  await withApp(async ({ page, load }) => {
    await load(rgb);
    await page.addScriptTag({ content: outputFiles[0].text });
    const trace = await page.evaluate((fps) => window.SafeVisionTrace.inspect(fps), rate);
    const target = 'runs/' + id + '-' + rate + 'fps.json';
    await mkdir('runs', { recursive: true });
    await writeFile(target, JSON.stringify({ id, rate, ...trace }, null, 2));
    console.table(
      trace.rows.map((row) =>
        Object.fromEntries(
          Object.entries(row).map(([key, v]) => [
            key,
            typeof v === 'number' ? Number(v.toFixed(3)) : v,
          ]),
        ),
      ),
    );
    console.log(target, trace.duration + ' s');
  });
} finally {
  await rm(dir, { recursive: true, force: true });
}
