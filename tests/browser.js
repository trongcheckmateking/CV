import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fallWindows, scoreAlerts } from '../scripts/mcf-labels.js';
import { renderReport, summarizeCamera } from '../scripts/report-falls.js';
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
    // Keep the underlying initialization error visible in CI for this synthetic clip.
    page.on('console', async (message) => {
      if (message.type() !== 'error') return;
      for (const arg of message.args()) {
        const reason = await arg.evaluate((err) => err?.cause?.message).catch(() => null);
        if (reason) console.error('Browser error cause:', reason);
      }
    });
    await page.locator('#demoBadge').waitFor({ state: 'visible' });
    assert.equal(await page.innerText('.version'), '1.0 RC1');
    assert.equal(await page.isChecked('#zoom'), true);
    assert.match(await analyze(), /25 mẫu/);
    assert.equal(await page.innerText('#fallCount'), '1');
    assert.equal(await page.locator('.event[data-kind=fall]').count(), 1);
    assert.ok(await page.isVisible('#comparison'));
    assert.match(await page.innerText('.event small'), /Bắt đầu .* · Báo nghi ngã /);
    assert.ok(await page.isChecked('#focus'));
    assert.ok(await page.isHidden('#prior'));
    assert.ok(await page.isChecked('#edge'));
    assert.ok(await page.isChecked('#axis'));
    assert.ok(await page.isChecked('#margin'));
    assert.match(await page.innerText('#current'), /v0\.16 · Mép ảnh và hai người/);
    assert.match(await page.innerText('#v15'), /v0\.15 · Ngã ngửa/);
    assert.match(await page.innerText('#v14'), /v0\.14 · Sau che và sát mép/);
    assert.match(await page.innerText('#v13'), /v0\.13 · Cúi và bám lại/);
    assert.ok(await page.isChecked('#recovery'));
    assert.match(await page.innerText('#v12'), /v0\.12 · Hai người/);
    assert.match(await page.innerText('#v11'), /v0\.11 · Ghế và ngã nhanh/);
    assert.ok(await page.isChecked('#people'));
    assert.match(await page.innerText('#v10'), /v0\.10 · Chống gối/);
    assert.ok(await page.isChecked('#seat'));
    assert.ok(await page.isChecked('#knee'));
    assert.match(await page.innerText('#v09'), /v0\.9 · Ổn định/);
    assert.match(await page.innerText('#v08'), /Luật 0\.8/);
    assert.ok(await page.isChecked('#stability'));
    assert.match(await page.innerText('#v07'), /Luật 0\.7/);
    assert.ok(await page.isChecked('#posture'));
    assert.ok(await page.isChecked('#rescue'));
    assert.match(await page.innerText('#status'), /Bám đồng thời hai người/);
    await page.uncheck('#focus');
    assert.ok(await page.isHidden('#rescue'));
    assert.ok(await page.isHidden('#posture'));
    assert.ok(await page.isHidden('#stability'));
    assert.ok(await page.isHidden('#knee'));
    assert.ok(await page.isHidden('#seat'));
    const focusCSV = page.waitForEvent('download');
    await page.click('#csv');
    const focused = await readFile(await (await focusCSV).path(), 'utf8');
    assert.match(
      focused,
      /bam_mot_nguoi.*tim_lai_khi_mat_dau.*xet_khuy_goi_va_cui_nhat_do.*kiem_tra_ngoi_xom_va_bam_nguoi.*nga_chong_goi_khi_khuat_chan.*nga_tu_ghe_va_nga_nhanh.*bam_hai_nguoi.*ma_quy_dao.*loc_cui_va_bam_lai.*cho_tu_giay.*tim_lai_sau_che_va_nga_sat_bien.*nga_ngua_khi_khuat_chan.*loc_di_sat_mep_va_tach_canh_bao/,
    );
    assert.match(
      focused,
      /"(?:oblique|collapse|plunge|knee|obscuredKnee|backward|seated|rapid|expansion|axial)","1","1","1","1","1","1","1","1"/,
    );
    assert.match(await analyze(), /25 mẫu/);
    assert.ok(await page.isVisible('#prior'));
    assert.match(await page.innerText('#prior'), /v0\.2\s+\d/);
    assert.match(await page.innerText('#previous'), /v0\.3 · Tìm xa/);
    assert.match(await page.innerText('#v04'), /v0\.4 · Tìm xa\s+0/);
    assert.match(await page.innerText('#current'), /v0\.5 · 2 vùng\s+1\s+00:/);
    assert.match(await page.innerText('.event p'), /Đường vàng/);
    const hasOverlay = () => {
      const canvas = document.getElementById('overlay');
      return canvas
        .getContext('2d')
        .getImageData(0, 0, canvas.width, canvas.height)
        .data.some(Boolean);
    };
    await page.waitForFunction(hasOverlay);
    await page.uncheck('#annotations');
    assert.equal(await page.evaluate(hasOverlay), false);
    await page.check('#annotations');
    assert.equal(await page.evaluate(hasOverlay), true);
    await page.click('#first');
    await page.waitForFunction(() => document.getElementById('movie').currentTime < 0.05);
    await page.click('#current button');
    await page.waitForFunction(() => {
      const video = document.getElementById('movie');
      return video.paused && !video.seeking && video.currentTime > 2;
    });
    assert.ok(await page.evaluate(hasOverlay));
    await page.uncheck('#secondary');
    const diagonal = page.waitForEvent('download');
    await page.click('#csv');
    assert.match(
      await readFile(await (await diagonal).path(), 'utf8'),
      /Nghi té ngã.*"oblique","1","1"/,
    );
    await page.click('#wideButton');
    await page.locator('#demoBadge').waitFor({ state: 'visible' });
    assert.ok(await page.isHidden('#comparison'));
    assert.ok(await page.isChecked('#secondary'));
    await page.uncheck('#secondary');
    assert.match(await analyze(), /25 mẫu/);
    assert.match(await page.innerText('#v04'), /v0\.4 · Tìm xa\s+1/);
    assert.match(await page.innerText('#current'), /v0\.5 · 1 vùng\s+1/);
    const marked = page.waitForEvent('download');
    await page.click('#csv');
    assert.match(
      await readFile(await (await marked).path(), 'utf8'),
      /Nghi té ngã.*"lateral","1","0"/,
    );
    await page.click('#companyButton');
    await page.locator('#demoBadge').waitFor({ state: 'visible' });
    assert.ok(await page.isChecked('#focus'));
    assert.equal(await page.innerText('#filename'), 'Ngã cạnh người ngồi');
    assert.match(await analyze(), /25 mẫu/);
    assert.equal(await page.innerText('#fallCount'), '1');
    assert.ok(await page.isVisible('#current button'));
    assert.match(await page.innerText('#status'), /mẫu nhờ quét bổ sung/);
    assert.equal(await page.isChecked('#hints'), false);
    await page.check('#hints');
    assert.ok(await page.isVisible('#hintsInfo'));
    assert.match(await analyze(), /25 mẫu/);
    assert.equal(await page.innerText('#fallCount'), '1');
    await page.uncheck('#hints');
    await page.uncheck('#margin');
    assert.match(await analyze(), /25 mẫu/);
    assert.match(await page.innerText('#current'), /v0\.15 · Ngã ngửa/);
    assert.ok(await page.isHidden('#v15'));
    await page.check('#margin');
    await page.uncheck('#axis');
    assert.ok(await page.isHidden('#margin'));
    assert.match(await analyze(), /25 mẫu/);
    assert.match(await page.innerText('#current'), /v0\.14 · Sau che và sát mép/);
    assert.ok(await page.isHidden('#v14'));
    await page.check('#axis');
    await page.uncheck('#edge');
    assert.ok(await page.isHidden('#axis'));
    assert.match(await analyze(), /25 mẫu/);
    assert.match(await page.innerText('#current'), /v0\.13 · Cúi và bám lại/);
    assert.ok(await page.isHidden('#v13'));
    await page.check('#edge');
    await page.uncheck('#recovery');
    assert.ok(await page.isHidden('#edge'));
    assert.ok(await page.isHidden('#hints'));
    assert.match(await analyze(), /25 mẫu/);
    assert.match(await page.innerText('#current'), /v0\.12 · Hai người/);
    assert.ok(await page.isHidden('#v12'));
    await page.check('#recovery');
    await page.uncheck('#people');
    assert.ok(await page.isHidden('#recovery'));
    assert.match(await analyze(), /25 mẫu/);
    assert.match(await page.innerText('#current'), /v0\.11 · Ghế và ngã nhanh/);
    assert.ok(await page.isHidden('#v11'));
    await page.check('#people');
    await page.uncheck('#seat');
    assert.ok(await page.isHidden('#people'));
    assert.match(await analyze(), /25 mẫu/);
    assert.match(await page.innerText('#current'), /v0\.10 · Chống gối/);
    assert.ok(await page.isHidden('#v10'));
    await page.check('#seat');
    await page.uncheck('#knee');
    assert.ok(await page.isHidden('#seat'));
    assert.match(await analyze(), /25 mẫu/);
    assert.match(await page.innerText('#current'), /v0\.9 · Ổn định/);
    assert.ok(await page.isHidden('#v09'));
    await page.check('#knee');
    await page.uncheck('#stability');
    assert.ok(await page.isHidden('#knee'));
    assert.ok(await page.isHidden('#seat'));
    assert.match(await analyze(), /25 mẫu/);
    assert.match(await page.innerText('#current'), /v0\.8 · Khụy gối/);
    assert.ok(await page.isHidden('#v08'));
    assert.match(await page.innerText('#v07'), /v0\.7 · Tìm lại/);
    await page.check('#stability');
    await page.uncheck('#posture');
    assert.match(await analyze(), /25 mẫu/);
    assert.match(await page.innerText('#current'), /v0\.7 · Tìm lại/);
    assert.ok(await page.isHidden('#v07'));
    await page.check('#posture');
    await page.uncheck('#rescue');
    assert.ok(await page.isHidden('#posture'));
    assert.ok(await page.isHidden('#stability'));
    assert.ok(await page.isHidden('#knee'));
    assert.ok(await page.isHidden('#seat'));
    assert.match(await analyze(), /25 mẫu/);
    assert.match(await page.innerText('#current'), /v0\.6 · Bám người/);
    assert.equal(await page.innerText('#fallCount'), '1');
    await page.check('#rescue');
    await page.uncheck('#focus');
    await page.click('#demoButton');
    await page.locator('#demoBadge').waitFor({ state: 'visible' });
    assert.equal(await page.isChecked('#zoom'), false);
    assert.ok(await page.isHidden('#secondary'));
    assert.ok(await page.isVisible('#wideButton'));
    assert.match(await analyze(), /25 mẫu/);
    assert.equal(await page.innerText('#fallCount'), '1');
    assert.match(await page.innerText('#current'), /v0\.5\s+1\s+00:/);
    await page.waitForFunction(hasOverlay);
    await page.check('#focus');
    await load(clip);
    assert.ok(await page.isHidden('#demoBadge'));
    assert.ok(await page.isHidden('#comparison'));
    assert.ok(await page.isHidden('#annotationLabel'));
    assert.equal(await page.locator('.event').count(), 0);
    assert.ok(await page.isVisible('#demoButton'));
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
    await page.waitForFunction(() => !document.getElementById('movie').paused);
    await page.click('#play');
    await page.uncheck('#pose');
    assert.ok(await page.isHidden('#focus'));
    await analyze();
    assert.ok(await page.isHidden('#comparison'));
    assert.equal(await page.innerText('#zoneCount'), '1');
    // Nine short ROI-only passes. The measurement does not change event labels.
    await page.click('#bench');
    await page.locator('#results').waitFor({ state: 'visible', timeout: 90000 });
    assert.equal(await page.locator('#benchRows tr').count(), 3);
    const jsonPending = page.waitForEvent('download');
    await page.click('#exportBench');
    const raw = await readFile(await (await jsonPending).path(), 'utf8');
    const result = JSON.parse(raw);
    assert.equal(result.runs.length, 9);
    assert.equal(result.version, '0.16');
    assert.deepEqual(
      result.summary.map((r) => r.rate),
      [3, 5, 8],
    );
    assert.equal(result.zone, true);
    assert.equal(result.secondary, false);
    assert.equal(result.focus, false);
    assert.equal(result.reacquire, false);
    assert.equal(result.usePosture, false);
    assert.equal(result.useStability, false);
    assert.equal(result.useKnee, false);
    assert.equal(result.useSeat, false);
    assert.equal(result.usePeople, false);
    assert.equal(result.useRecovery, false);
    assert.equal(result.useEdge, false);
    assert.equal(result.useAxis, false);
    assert.equal(result.useMargin, false);
    assert.equal(raw.includes('sample.mp4'), false);
    assert.equal(await page.locator('.event').count(), 1);
    // Full ONNX inference offline with no selected zone and no pose engine.
    await page.click('#clear');
    await page.check('#track');
    await page.selectOption('#category', '63');
    assert.ok(await page.isHidden('#results'));
    const onlyItems = await analyze();
    assert.match(onlyItems, /Chưa xác lập được đồ vật/);
    assert.equal(await page.innerText('#moveCount'), '0');
    assert.equal(await page.innerText('#zoneCount'), '—');
    await page.check('#pose');
    await page.click('#bench');
    await page.locator('#benchBar').waitFor({ state: 'visible' });
    await page.click('#bench');
    await page.waitForFunction(() => !document.getElementById('pose').disabled);
    assert.match(await page.innerText('#benchState'), /Đã dừng đo/);
    assert.ok(await page.isHidden('#results'));
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth));
    await page.click('#demoButton');
    await page.locator('#demoBadge').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#track').isChecked(), false);
    assert.equal(await page.locator('#rate').inputValue(), '5');
    await page.click('#wideButton');
    await page.locator('#demoBadge').waitFor({ state: 'visible' });
    assert.ok(await page.isChecked('#zoom'));
    await page.click('#obliqueButton');
    await page.locator('#demoBadge').waitFor({ state: 'visible' });
    assert.equal(await page.innerText('#filename'), 'Ngã chéo về phía camera');
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth));
    // Only public timestamps and simulated predictions, including two falls in one clip.
    const reports = [1, 2].map((camera) =>
      summarizeCamera(
        Array.from({ length: 24 }, (_, i) => {
          const windows = fallWindows(i + 1, camera);
          return {
            id: 'chute' + String(i + 1).padStart(2, '0') + '-cam' + camera,
            windows,
            priorEvents: [],
            singleTimed: scoreAlerts(windows, []),
            events: camera === 2 && i === 3 ? [{ at: windows[1].end }] : [],
          };
        }),
        camera,
      ),
    );
    await page.goto('about:blank');
    await page.setContent(await renderReport(reports));
    assert.ok(await page.locator('#external').isHidden());
    assert.equal(await page.locator('#cases button').count(), 23);
    assert.match(await page.innerText('#caption'), /Camera 2 · 1\/23/);
    assert.match(await page.innerText('#details'), /04\.2/);
    await page.locator('#cases button').first().click();
    assert.match(await page.innerText('#details'), /Không báo/);
    await page.locator('#summary button').first().click();
    assert.match(await page.innerText('#caption'), /Camera 1 · 0\/23/);
    const scores = [1, 2, 3].map((detected) => ({
      detected,
      falls: 5,
      activities: 6,
      flagged: 0,
      alerts: detected,
    }));
    await page.goto('about:blank');
    await page.setContent(await renderReport(reports, [{ name: 'Mẫu', scores }]));
    assert.ok(await page.locator('#external').isVisible());
    assert.deepEqual(await page.locator('#clipSummary td').allTextContents(), [
      '1/5',
      '2/5',
      '3/5',
      '0/6',
      '3',
    ]);
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth));
    console.log(
      'Offline pose + YOLOX, ROI, replay, CSV, benchmark, cancellation and narrow viewport passed.',
    );
  });
} finally {
  await rm(dir, { recursive: true, force: true });
}
