import assert from 'node:assert/strict';
import { withApp } from '../scripts/browser.js';
import { readFile } from 'node:fs/promises';
await withApp(async ({ page: p }) => {
  p.on('pageerror', (err) => console.error(err.stack));
  await p.locator('#demoBadge').waitFor({ state: 'visible' });
  await p.click('#watchTab');
  await p.waitForFunction(() => !document.getElementById('liveRun').disabled);
  const visibleImage = () =>
    p.evaluate(() => {
      const cv = document.querySelector('#watchCanvas');
      return cv
        .getContext('2d')
        .getImageData(0, 0, cv.width, cv.height)
        .data.some((n, i) => i % 4 !== 3 && n > 50);
    });
  assert.ok(await visibleImage());
  const c = await p.locator('#watchCanvas').boundingBox();
  await p.click('#drawRest');
  await p.mouse.move(c.x + c.width * 0.5, c.y + c.height * 0.5);
  await p.mouse.down();
  await p.mouse.move(c.x + c.width * 0.85, c.y + c.height * 0.85);
  await p.mouse.up();
  assert.ok(await p.isVisible('#noRest'));
  await p.check('#watchItems');
  await p.check('#lowLight');
  await p.click('#liveRun');
  await p.waitForFunction(
    () => document.querySelector('#liveBadge').textContent === 'Hoàn tất',
    null,
    { timeout: 90000 },
  );
  assert.equal(await p.innerText('#liveFrames'), '25');
  assert.match(await p.innerText('#liveLog'), /Nghi ngã/);
  const download = p.waitForEvent('download');
  await p.click('#liveExport');
  const data = JSON.parse(await readFile(await (await download).path()));
  assert.equal(data.version, '1.0 RC2');
  assert.equal(data.stats.frames, 25);
  assert.equal(data.stats.lowLight, true);
  const fall = data.events.find((e) => e.kind === 'fall');
  assert.ok(fall?.reason?.length > 10);
  assert.ok((await p.innerText('#liveLog')).includes(fall.reason));
  assert.ok(!('x' in fall) && !('y' in fall));
  assert.equal(data.stats.workerRuns, 25);
  assert.equal(data.stats.objectRuns, 25);
  assert.ok(data.stats.samplesPerSecond > 0);
  assert.match(await p.innerText('#liveThroughput'), /25 mẫu/);
  await p.uncheck('#watchItems');
  assert.ok(data.events.some((e) => e.kind === 'fall'));
  assert.ok(!JSON.stringify(data).includes('body'));
  await p.click('#noRest');
  // Synthetic camera, no permissions or physical cameras needed on CI.
  await p.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 240;
    const g = c.getContext('2d');
    const media = c.captureStream(24);
    window.mockStream = media;
    window.timer = setInterval(() => {
      g.fillStyle = '#254456';
      g.fillRect(0, 0, 320, 240);
    }, 40);
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: async () => media },
      configurable: true,
    });
  });
  await p.check('#dynamicRate');
  await p.click('#liveCam');
  await p.waitForFunction(
    () =>
      document.querySelector('#liveBadge').textContent === 'Webcam đang bật' &&
      Number(document.querySelector('#liveFrames').textContent) >= 3,
    null,
    { timeout: 30000 },
  );
  assert.equal(await p.isDisabled('#reviewTab'), true);
  await p.click('#liveRun');
  await p.waitForFunction(
    () => document.querySelector('#liveBadge').textContent === 'Webcam đã tắt',
  );
  assert.equal(
    await p.evaluate(() => {
      clearInterval(window.timer);
      return window.mockStream.active;
    }),
    false,
  );
  assert.equal(await p.isDisabled('#reviewTab'), false);
  await p.setInputFiles('#liveInput', 'assets/fall-demo.mp4');
  await p.waitForFunction(() => !document.getElementById('liveRun').disabled);
  assert.ok(await visibleImage());
  for (const width of [360, 1280]) {
    await p.setViewportSize({ width, height: 960 });
    for (const mode of ['board', 'watch', 'review']) {
      await p.click('#' + mode + 'Tab');
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        true,
        mode + ' ' + width,
      );
      if (mode === 'board') assert.equal(await p.locator('.accept tbody tr').count(), 10);
      if (process.env.SV_QA)
        await p.screenshot({ path: process.env.SV_QA + '/' + mode + width + '.png' });
    }
  }
  console.log('Integrated station, demo, download, simulated camera, release and ten rows OK');
});
