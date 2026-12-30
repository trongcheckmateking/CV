import { readFileSync } from 'node:fs';
import { PeopleMonitor } from '../src/core/people.js';
import { originals, folder, sparse, groups } from './people-samples.js';
import { replaySeat, shortFall } from './report-seat.js';
import { summarize } from './report-stability.js';
import { searchPerson } from '../src/core/people-search.js';

export const configurations = ['baseline', 'single', 'fullFrame', 'current'];
export function extend(row, frame) {
  if (!!sparse(row) !== !!frame) throw Error('Thiếu hoặc thừa mẫu bổ sung.');
  if (!frame) return { bodies: row.body ? [row.body] : [], local: null };
  const { bodies, local, searched } = frame;
  if (
    bodies.length !== row.candidates + Number(row.crop && !!row.body) ||
    !!searchPerson(bodies, row.motion, row.shape) !== searched ||
    (local && !searched)
  )
    throw Error('Sai số người hoặc vùng tìm.');
  return frame;
}
export function evaluateClip(record, observations, inspect) {
  const { rows, ...clip } = record;
  if (
    clip.id !== observations.id ||
    rows.length !== observations.samples ||
    clip.rate !== 5 ||
    Object.keys(observations.frames).some((i) => !rows[i] || String(Number(i)) !== i)
  )
    throw Error('Sai quan sát.');
  clip.baseline = replaySeat(record, {});
  const monitors = {
    single: new PeopleMonitor(1),
    fullFrame: new PeopleMonitor(),
    current: new PeopleMonitor(),
  };
  for (const k of Object.keys(monitors))
    clip[k] = { alerts: [], people: [], modes: [], duplicates: 0 };
  clip.stats = { samples: rows.length, searches: 0, found: 0, together: 0, ties: 0 };
  for (const [i, row] of rows.entries()) {
    const t = i / clip.rate;
    const { bodies, local, searched } = extend(row, observations.frames[i]);
    if (searched) clip.stats.searches++;
    if (local) clip.stats.found++;
    const index = clip.baseline.alerts.indexOf(t);
    const events = index < 0 ? [] : [{ kind: 'fall', at: t, mode: clip.baseline.modes[index] }];
    for (const [k, monitor] of Object.entries(monitors)) {
      const result = monitor.step(
        t,
        {
          bodies: !local || k === 'fullFrame' ? bodies : [...bodies, local],
          selected: row.body,
          motion: row.motion,
          shape: row.shape,
          events,
        },
        i === rows.length - 1,
      );
      if (k === 'current') {
        if (result.visible.length > 1) clip.stats.together++;
        if (result.ambiguous) clip.stats.ties++;
        inspect?.(i, row.body, result);
      }
      for (const e of result.events) {
        if (e.kind !== 'fall' || e.at !== t) throw Error('Sai thời điểm.');
        // A simultaneous pair counts once for the single-event clip metric.
        if (clip[k].alerts.at(-1) === t) {
          clip[k].duplicates++;
          continue;
        }
        clip[k].alerts.push(t);
        clip[k].people.push(e.person ?? null);
        clip[k].modes.push(e.mode);
      }
    }
  }
  return clip;
}
export function report(clips, paired = true) {
  const out = { stats: {}, changes: [] };
  for (const c of clips) {
    for (const [key, n] of Object.entries(c.stats)) out.stats[key] = (out.stats[key] ?? 0) + n;
    if (String(c.baseline.alerts) !== String(c.current.alerts))
      out.changes.push({
        id: c.id,
        before: c.baseline.alerts,
        after: c.current.alerts,
        modes: c.current.modes,
        interval: c.interval,
        fall: c.fall,
      });
  }
  for (const k of configurations) {
    const q = summarize(clips, k, paired);
    q.short = summarize(clips.filter(shortFall), k, paired).groups;
    q.simultaneous = clips.reduce((n, c) => n + (c[k].duplicates ?? 0), 0);
    out[k] = q;
  }
  return out;
}
export function evaluatePeople(set, inspect) {
  const clips = [];
  for (const r of originals(set)) {
    const o = JSON.parse(readFileSync(folder + r.id + '.json', 'utf8'));
    clips.push(evaluateClip(r, o, inspect && ((...args) => inspect(r, ...args))));
  }
  return { set, ...report(clips) };
}
if (import.meta.main) {
  const keys = process.argv.slice(2);
  console.log(
    JSON.stringify(
      Object.fromEntries((keys.length ? keys : groups).map((k) => [k, evaluatePeople(k)])),
    ),
  );
}
