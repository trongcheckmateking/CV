// Frozen two-view study. The application sees pixels from only one camera at a time.
import { readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { readTrial, selectFrames, encodeFrames } from './prepare-upfall.js';
import { measureClip } from './compare-external.js';
import { traceBundle } from './trace-bundle.js';
import { withApp } from './browser.js';

export function validateMetadata(text, subject, activity, frames, expectedTrial = 1) {
  const [, ...rows] = text.trim().split(/\r?\n/);
  const cameras = new Set();
  for (const line of rows) {
    const [s, a, , , trial, c, n] = line.split(',').map(Number);
    if (
      s !== subject ||
      a !== activity ||
      trial !== expectedTrial ||
      ![1, 2].includes(c) ||
      n !== frames ||
      cameras.has(c)
    )
      throw Error('Thông tin ảnh khác mã thử nghiệm hoặc số khung CSV.');
    cameras.add(c);
  }
  if (cameras.size !== 2) throw Error('Thiếu góc quay.');
}

export function pairInputs(subject, activity, trial = 1) {
  if (![1, 2, 3].includes(trial)) throw Error('Sai lần quay.');
  if (
    ![2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 16, 17].includes(subject) ||
    !Number.isInteger(activity) ||
    activity < 1 ||
    activity > 11
  )
    throw Error('Chọn S2–S9 hoặc S11–S17 và hoạt động từ 1 đến 11.');
  const dir = 'data/upfall/Subject' + subject + '/Activity' + activity + '/Trial' + trial;
  const csv = readFileSync(dir + '/dataset.csv', 'utf8');
  const { times, interval } = readTrial(csv, subject, activity, trial);
  validateMetadata(
    readFileSync(dir + '/metadata.csv', 'utf8'),
    subject,
    activity,
    times.length,
    trial,
  );
  const selected = selectFrames(csv, subject, activity, trial);
  return [1, 2].map((camera) => ({
    id: 'up-s' + subject + '-a' + activity + '-c' + camera + (trial === 1 ? '' : '-t' + trial),
    subject,
    activity,
    camera,
    interval,
    fall: activity <= 5,
    distinct: new Set(selected.map((r) => r.name)).size,
    maxErrorMs: Math.max(...selected.map((r) => r.errorMs)),
    files: selected.map((r) => dir + '/Camera' + camera + '/' + r.name),
  }));
}

if (import.meta.main) {
  const [subject, first = 1, last = 11] = process.argv.slice(2).map(Number);
  if (!(first <= last)) throw Error('Dùng node scripts/paired-upfall.js 11|12 [đầu cuối]');
  const clips = [];
  for (let a = first; a <= last; a++) {
    for (const { files, ...clip } of pairInputs(subject, a)) {
      encodeFrames(files, clip.id);
      clips.push({ ...clip, runs: [] });
    }
  }
  const content = await traceBundle();
  for (let pass = 1; pass <= 2; pass++) {
    await withApp(async ({ page, load }) => {
      await page.addScriptTag({ content });
      for (const clip of clips) {
        await load('data/external/' + clip.id + '.mp4');
        const trace = await page.evaluate(() => window.SafeVisionTrace.inspect(5, true));
        if (trace.duration !== 10) throw Error('Cần clip 10 giây.');
        clip.runs.push(measureClip(trace));
        console.log(clip.id, 'lượt', pass, trace.rows.length, 'mẫu');
      }
    });
  }
  await mkdir('runs/paired', { recursive: true });
  for (const clip of clips)
    await writeFile('runs/paired/' + clip.id + '.json', JSON.stringify(clip, null, 2));
}
