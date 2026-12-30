// A second decode through the controls of the packaged app. Only counts and
// the first alert per detector are exposed by the comparison table.
import { mkdir, writeFile } from 'node:fs/promises';
import { cohort } from './posture-samples.js';
import { withApp } from './browser.js';

const [part = 1, count = 1] = process.argv.slice(2).map(Number);
if (!Number.isInteger(part) || !Number.isInteger(count) || part < 1 || part > count || count > 12)
  throw Error('Sai số thứ tự phần.');
const out = 'runs/v08/ui';
await mkdir(out, { recursive: true });
const clips = cohort('up').filter((_, i) => i % count === part - 1);
await withApp(async ({ page, load, analyze }) => {
  await page.locator('#demoBadge').waitFor({ state: 'visible' });
  if (await page.locator('#stability').count()) await page.uncheck('#stability');
  for (const { id } of clips) {
    await load('data/external/' + id + '.mp4');
    await page.waitForFunction(
      (name) =>
        document.querySelector('#filename').textContent === name &&
        document.querySelector('#movie').readyState >= 2,
      id + '.mp4',
    );
    const status = await analyze();
    if (
      !status.includes('50 mẫu') ||
      !(await page.isVisible('#v07')) ||
      !(await page.isVisible('#current'))
    )
      throw Error(id + ': ' + status);
    const result = await page.evaluate(() =>
      ['v07', 'current'].map((key) => {
        const cells = document.getElementById(key).cells;
        const count = Number(cells[1].textContent);
        const first = count ? Number(cells[2].textContent.split(':').at(-1)) : null;
        return { count, first };
      }),
    );
    if (result.some((r) => !Number.isInteger(r.count) || (r.count && !Number.isFinite(r.first))))
      throw Error('Sai dữ liệu bảng');
    await writeFile(out + '/' + id + '.json', JSON.stringify(result));
    console.log(id, JSON.stringify(result));
  }
});
