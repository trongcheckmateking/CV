// Academic use only. Input: original URFD cam0 preview MP4s obtained by the researcher.
import { mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { withApp } from './browser.js';

const folder = process.argv[2] || 'data/urfd';
const first = Number(process.argv[3] || 11),
  last = Number(process.argv[4] || 15);
if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 || first > last || last > 30)
  throw new Error('Expected an inclusive range within 1–30.');
const scratch = await mkdtemp(join(tmpdir(), 'sv-urfd-'));
const rows = [];
try {
  await withApp(async ({ page, load, analyze }) => {
    for (const kind of ['fall', 'adl']) {
      for (let i = first; i <= last; i++) {
        const id = kind + '-' + String(i).padStart(2, '0');
        const rgb = join(scratch, id + '.mp4');
        execFileSync('ffmpeg', [
          '-v',
          'error',
          '-i',
          join(folder, id + '-cam0.mp4'),
          '-vf',
          'crop=320:240:320:0',
          '-pix_fmt',
          'yuv420p',
          '-an',
          '-c:v',
          'libx264',
          '-crf',
          '16',
          rgb,
        ]);
        await load(rgb);
        const status = await analyze();
        const evidence = await page.locator('.event .time').allTextContents();
        const actual = kind === 'fall';
        const predicted = evidence.length > 0;
        const result = (actual === predicted ? 'T' : 'F') + (predicted ? 'P' : 'N');
        rows.push({ id, result, evidence, status });
        console.log(id, result, evidence.join(' '), status);
      }
    }
  });
  const counts = Object.fromEntries(
    ['TP', 'FN', 'TN', 'FP'].map((key) => [key, rows.filter((row) => row.result === key).length]),
  );
  console.log(counts);
  await mkdir('runs', { recursive: true });
  await writeFile('runs/urfd-' + first + '-' + last + '.json', JSON.stringify(rows, null, 2));
} finally {
  await rm(scratch, { recursive: true, force: true });
}
