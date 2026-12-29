// Post-hoc diagnostic only. Never feed future observations to the deployed detector.
import { readFile, writeFile } from 'node:fs/promises';
import { withApp } from './browser.js';
import { traceBundle } from './trace-bundle.js';
import { matchAlerts } from './mcf-labels.js';

// At 5 FPS, look for two consecutive upright full-frame observations near the
// pre-motion height, in the 1.2 s after an alert. Unknown evidence is not recovery.
export function returnCheck(rows, index) {
  const event = rows[index];
  const reference = rows
    .slice(0, index)
    .findLast((r) => r.t <= event.v05Start && event.v05Start - r.t <= 1.6 && r.up >= 0.82);
  if (!reference) return 'no-reference';
  const later = rows.slice(index + 1, index + 7);
  const near = (r) =>
    r.up >= 0.82 && Math.abs(r.centerY - reference.centerY) <= 0.5 * reference.length;
  if (later.some((r, i) => i > 0 && near(r) && near(later[i - 1]))) return 'returned';
  if (later.length < 6 || later.every((r) => r.centerY === null)) return 'unknown';
  return 'unconfirmed';
}

if (import.meta.main) {
  const group = process.argv[2];
  if (!['s1', 's10', '7', '8'].includes(group)) throw Error('Chọn s1, s10, 7 hoặc 8.');
  const up = group.startsWith('s');
  const name = up ? 'external-v05-' + group : 'falls-v05-mcf-1-24-5-cam' + group + '-zoom';
  const clips = JSON.parse(await readFile('runs/' + name + '.json', 'utf8'));
  const results = [];
  await withApp(async ({ page, load }) => {
    await page.addScriptTag({ content: await traceBundle() });
    for (const clip of clips) {
      const alerts = up ? clip.v05 : clip.events;
      if (!alerts.length) continue;
      // Inspect all UP-Fall alerts and all MCF clips with extra alerts, including any true match in that clip.
      const extras = up
        ? []
        : matchAlerts(
            clip.windows,
            alerts.map((e) => e.at),
          ).extra;
      if (!up && !extras.length) continue;
      await load((up ? 'data/external/' : 'data/mcf/') + clip.id + '.mp4');
      const { rows } = await page.evaluate(() => window.SafeVisionTrace.inspect(5, true));
      const replay = rows.filter((r) => r.v05);
      const stable =
        alerts.length === replay.length &&
        alerts.every((e, i) => replay[i].t === e.at && replay[i].v05 === e.mode);
      for (const event of alerts)
        results.push({
          id: clip.id,
          at: event.at,
          mode: event.mode,
          positive: up ? clip.fall : !extras.includes(event.at),
          outcome: stable
            ? returnCheck(
                rows,
                rows.findIndex((r) => r.t === event.at),
              )
            : 'changed',
        });
    }
  });
  await writeFile('runs/return-v05-' + group + '.json', JSON.stringify(results, null, 2));
  console.table(results);
}
