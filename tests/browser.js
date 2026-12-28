import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withApp } from '../scripts/browser.js';

const dir = await mkdtemp(join(tmpdir(), 'safevision-'));
const clip = join(dir, 'sample.mp4');
try {
  // The yellow square disappears two seconds after the clip begins.
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'color=c=0x314856:s=640x360:d=6:r=15',
    '-vf',
    "drawbox=x=100:y=100:w=120:h=120:color=0xFFCC66:t=fill:enable='lt(t,2)'",
    '-pix_fmt',
    'yuv420p',
    '-c:v',
    'libx264',
    clip,
  ]);
  await withApp(async ({ page, load, analyze }) => {
    await load(clip);
    const b = await page.locator('#overlay').boundingBox();
    const box = (x, y) => [b.x + (b.width * x) / 640, b.y + (b.height * y) / 360];
    await page.mouse.move(...box(101, 101));
    await page.mouse.down();
    await page.mouse.move(...box(219, 219), { steps: 5 });
    await page.mouse.up();
    await page.locator('#clear').waitFor({ state: 'visible' });
    const status = await analyze();
    assert.match(status, /30 mẫu/);
    assert.equal(await page.innerText('#fallCount'), '0');
    assert.equal(await page.innerText('#zoneCount'), '1');
    const event = page.locator('.event');
    await event.locator('select').selectOption({ label: 'Đúng' });
    const pending = page.waitForEvent('download');
    await page.click('#csv');
    const file = await pending;
    const csv = await readFile(await file.path(), 'utf8');
    assert.match(csv, /"2\.000","4\.000","Đúng"/);
    await event.locator('button').click();
    await page.waitForFunction(() => !document.querySelector('video').paused);
    await page.click('#play');
    await page.uncheck('#pose');
    await analyze();
    assert.equal(await page.innerText('#zoneCount'), '1');
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth));
    console.log('Offline inference, ROI, replay, CSV and narrow viewport passed.');
  });
} finally {
  await rm(dir, { recursive: true, force: true });
}
