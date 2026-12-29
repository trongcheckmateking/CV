// Offline replication of the two clip-level probes in experiments/v0.5-transfer-protocol.md.
import { mkdir, writeFile } from 'node:fs/promises';
import { withApp } from './browser.js';
import { traceBundle } from './trace-bundle.js';

const variants = ['v04', 'single', 'v05'];
export function trials(group) {
  const up = ['s1', 's10'].includes(group);
  if (!up && group !== 'unidata') throw Error('Chọn s1, s10 hoặc unidata.');
  return Array.from({ length: up ? 11 : 5 }, (_, index) => ({
    id: up ? 'up-' + group + '-a' + (index + 1) : 'fall_000' + (index + 1),
    fall: index < 5,
  }));
}

export function measureClip({ duration, rows }) {
  if (
    !Number.isFinite(duration) ||
    duration <= 0 ||
    rows.length !== Math.ceil(duration * 5) ||
    rows.some(
      (r, i) => r.t !== i / 5 || variants.some((k) => r[k] !== null && typeof r[k] !== 'string'),
    )
  )
    throw Error('Thiếu mẫu hoặc sai thời gian phân tích 5 FPS.');
  return {
    duration,
    samples: rows.length,
    visible: rows.filter((r) => r.centerY !== null).length,
    recovered: rows.filter((r) => r.recovered).length,
    upright: rows.filter((r) => r.up !== null && r.up >= 0.82).length,
    review: rows.some((r) => r.review),
    ...Object.fromEntries(
      variants.map((k) => [k, rows.filter((r) => r[k]).map((r) => ({ at: r.t, mode: r[k] }))]),
    ),
  };
}

export function summarizeClips(group, results) {
  const expected = trials(group);
  if (
    results.length !== expected.length ||
    expected.some(({ id, fall }, i) => id !== results[i].id || fall !== results[i].fall)
  )
    throw Error('Sai thử nghiệm, thiếu clip hoặc sai nhãn.');
  const positive = results.filter((r) => r.fall);
  const negative = results.filter((r) => !r.fall);
  return variants.map((version) => ({
    version,
    falls: positive.length,
    detected: positive.filter((r) => r[version].length > 0).length,
    activities: negative.length,
    flagged: negative.filter((r) => r[version].length > 0).length,
    falseAlerts: negative.reduce((n, r) => n + r[version].length, 0),
    alerts: results.reduce((n, r) => n + r[version].length, 0),
  }));
}

if (import.meta.main) {
  const group = process.argv[2];
  const clips = trials(group);
  const results = [];
  await withApp(async ({ page, load }) => {
    await page.addScriptTag({ content: await traceBundle() });
    for (const clip of clips) {
      await load('data/external/' + clip.id + '.mp4');
      const trace = await page.evaluate(() => window.SafeVisionTrace.inspect(5, true));
      if (group !== 'unidata' && trace.duration !== 10) throw Error('UP-Fall cần đúng 10 giây.');
      results.push({ ...clip, ...measureClip(trace) });
      console.log(clip.id, trace.rows.length, 'mẫu');
    }
  });
  const summary = summarizeClips(group, results);
  await mkdir('runs', { recursive: true });
  await writeFile('runs/external-v05-' + group + '.json', JSON.stringify(results, null, 2));
  console.table(summary);
}
