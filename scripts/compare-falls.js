// Paired comparisons by clip and, where available, by event. Each video is decoded exactly once for all rules.
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { withApp } from './browser.js';
import { prepareRGB } from './urfd-input.js';
import { traceBundle } from './trace-bundle.js';
import { fallWindows, scoreAlerts } from './mcf-labels.js';

const [dataset = 'urfd', start = '16', end = '30', fps = '5', zoom = 'off', camera = '1'] =
  process.argv.slice(2);
const first = Number(start),
  last = Number(end),
  rate = Number(fps);
if (
  !['off', 'zoom'].includes(zoom) ||
  !['urfd', 'mcf'].includes(dataset) ||
  !(camera === '1' || (dataset === 'mcf' && /^[1-8]$/.test(camera))) ||
  ![3, 5, 8].includes(rate) ||
  !Number.isInteger(first) ||
  !Number.isInteger(last) ||
  first < 1 ||
  first > last ||
  last > (dataset === 'mcf' ? 24 : 40)
)
  throw new Error('Dùng compare:falls -- urfd|mcf đầu cuối 3|5|8 [off|zoom] [1–8]');

const clips = [];
for (let i = first; i <= last; i++) {
  const suffix = String(i).padStart(2, '0');
  if (dataset === 'mcf') {
    const windows = fallWindows(i, Number(camera));
    clips.push({ id: 'chute' + suffix + '-cam' + camera, fall: windows.length > 0, windows });
  } else {
    if (i <= 30) clips.push({ id: 'fall-' + suffix, fall: true });
    clips.push({ id: 'adl-' + suffix, fall: false });
  }
}
const temp = await mkdtemp(join(tmpdir(), 'sv-eval-'));
const rows = [];
try {
  await withApp(async ({ page, load }) => {
    await page.addScriptTag({ content: await traceBundle() });
    for (const { id, fall, windows } of clips) {
      await load(
        dataset === 'urfd' ? prepareRGB('data/urfd', temp, id) : join('data/mcf', id + '.mp4'),
      );
      const trace = await page.evaluate(
        ([fps, useZoom]) => window.SafeVisionTrace.inspect(fps, useZoom),
        [rate, zoom === 'zoom'],
      );
      const label = (positive) => (fall ? (positive ? 'TP' : 'FN') : positive ? 'FP' : 'TN');
      const priorEvents = trace.rows
        .filter((row) => row.v04)
        .map((row) => ({ mode: row.v04, start: row.v04Start, at: row.t }));
      const prior = label(priorEvents.length > 0);
      const events = trace.rows
        .filter((row) => row.v05)
        .map((row) => ({ mode: row.v05, start: row.v05Start, at: row.t }));
      const singleAlerts = trace.rows.filter((r) => r.single).map((r) => r.t);
      const current = label(events.length > 0);
      rows.push({
        id,
        v02: label(trace.rows.some((row) => row.confirmed)),
        v03: label(trace.rows.some((row) => row.v03)),
        prior,
        priorEvents,
        single: label(singleAlerts.length > 0),
        current,
        duration: trace.duration,
        visible: trace.rows.filter((r) => r.centerY !== null).length,
        samples: trace.rows.length,
        recovered: trace.rows.filter((r) => r.recovered).length,
        events,
        ...(windows && {
          windows,
          singleTimed: scoreAlerts(windows, singleAlerts),
          priorTimed: scoreAlerts(
            windows,
            priorEvents.map((e) => e.at),
          ),
          timed: scoreAlerts(
            windows,
            events.map((e) => e.at),
          ),
        }),
        review: trace.rows.some((r) => r.review),
      });
      console.log(id, prior, current, events.map((e) => e.mode + '@' + e.at.toFixed(2)).join(','));
    }
  });
  if (dataset === 'mcf')
    for (const key of ['priorTimed', 'singleTimed', 'timed']) {
      console.log(
        'Theo thời điểm',
        key === 'priorTimed' ? '0.4' : key === 'singleTimed' ? '0.5 (một vùng)' : '0.5',
        Object.fromEntries(
          ['tp', 'fp', 'fn'].map((k) => [k, rows.reduce((total, r) => total + r[key][k], 0)]),
        ),
      );
    }
  for (const key of ['prior', 'current']) {
    console.log(
      key,
      Object.fromEntries(
        ['TP', 'FP', 'FN', 'TN'].map((label) => [
          label,
          rows.filter((row) => row[key] === label).length,
        ]),
      ),
    );
  }
  await mkdir('runs', { recursive: true });
  await writeFile(
    'runs/falls-v05-' +
      [dataset, first, last, rate].join('-') +
      (camera === '1' ? '' : '-cam' + camera) +
      (zoom === 'zoom' ? '-zoom' : '') +
      '.json',
    JSON.stringify(rows, null, 2),
  );
} finally {
  await rm(temp, { recursive: true, force: true });
}
