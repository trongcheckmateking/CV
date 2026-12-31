import { execFileSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import { ReviewFlags } from '../src/core/review-flags.js';
import { SeparateAlerts } from '../src/core/separate.js';
import { WalkRule } from '../src/core/walk.js';
import { known, records } from './descent-study.js';
import { evaluate } from './report-descent.js';
import { summarize } from './report-stability.js';
import { source } from './people-samples.js';

export const development = [...known, 'third'];
export const variants = ['baseline', 'walk', 'separate', 'current'];
function aspect(id) {
  // Match the decoded input and the cap used in analyze(). The original
  // RGB-only crop in prepareRGB is 320x240; all UP-Fall frames are square.
  if (id.startsWith('up-')) return 1;
  if (/^(fall|adl)-/.test(id)) return 4 / 3;
  const [w, h] = execFileSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-show_entries',
      'stream=width,height',
      '-of',
      'csv=p=0',
      source(id),
    ],
    { encoding: 'utf8' },
  )
    .trim()
    .split(',')
    .map(Number);
  const s = Math.min(1, 896 / w, 768 / h);
  return Math.round(s * w) / Math.round(s * h);
}
export function measure(label, rows, live) {
  const width = aspect(label.id),
    walk = new WalkRule(width),
    full = new WalkRule(width),
    review = new ReviewFlags(),
    separate = new SeparateAlerts();
  const clip = { ...label, trial: label.id.match(/-t([23])$/)?.[1], samples: rows.length };
  for (const name of variants) clip[name] = { alerts: [], events: [], held: [], cleared: [] };
  const original = evaluate(label, rows, live, (t, tracked, selected, frame) => {
    const end = Math.round(t * 5) === rows.length - 1;
    const base = { ...tracked, events: review.step(t, tracked, selected) };
    const apart = separate.step(t, base, frame);
    const outputs = {
      baseline: base,
      walk: walk.step(t, base, end, frame.bodies),
      separate: apart,
      current: full.step(t, apart, end, frame.bodies),
    };
    for (const [name, r] of Object.entries(outputs)) {
      const data = clip[name];
      if (r.walkHeld != null) data.held.push(t);
      if (r.walkCleared != null) data.cleared.push([r.walkCleared, t]);
      if (end && r.walkPending) throw Error('Còn báo đang chờ.');
      for (const e of r.events)
        if (e.kind === 'fall') {
          if (e.at !== t) throw Error('Sai thời điểm phát.');
          // Legacy matching counts timestamps. Keep per-person events separately.
          if (data.alerts.at(-1) !== t) data.alerts.push(t);
          data.events.push({
            at: t,
            mode: e.mode,
            person: e.person,
            repeatOf: e.repeatOf,
            companion: e.companion,
            delayedFrom: e.delayedFrom,
          });
        }
    }
  });
  if (!isDeepStrictEqual(original.current.alerts, clip.baseline.alerts))
    throw Error('Sai đối chứng 0.15.');
  return clip;
}
export function results(group) {
  const clips = records(group, measure);
  if (!clips.length) throw Error('Thiếu video.');
  const report = { count: clips.length, samples: clips.reduce((n, q) => n + q.samples, 0) };
  for (const name of variants) {
    const events = clips.flatMap((c) => c[name].events);
    const merged = events.filter((e) => e.repeatOf != null).length;
    report[name] = {
      ...summarize(clips, name),
      signals: events.length,
      merged,
      cards: events.length - merged,
      companions: events.filter((e) => e.companion).length,
      held: clips.flatMap((c) => c[name].held).length,
      cleared: clips.flatMap((c) => c[name].cleared).length,
    };
  }
  report.changes = clips.filter((c) => variants.some((k) => !isDeepStrictEqual(c[k], c.baseline)));
  return report;
}
if (import.meta.main) {
  const sets = process.argv.slice(2);
  console.log(
    JSON.stringify(
      Object.fromEntries(
        (sets.length ? sets : development).map((group) => [group, results(group)]),
      ),
    ),
  );
}
