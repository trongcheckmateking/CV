import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { PeopleMonitor } from '../src/core/people.js';
import { RecoveryRule } from '../src/core/relink.js';
import { BorderRule } from '../src/core/border.js';
import { AxisReturn } from '../src/core/axis-return.js';
import { cache, records, targets, known } from './descent-study.js';
import { summarize } from './report-stability.js';
import { shortFall } from './report-seat.js';
export function evaluate(label, rows, live, inspect) {
  const people = new PeopleMonitor(),
    recovery = new RecoveryRule(),
    border = new BorderRule(),
    hold = new AxisReturn(),
    full = new AxisReturn(),
    replay = [];
  const requests = targets(rows),
    searches = Object.keys(requests).length;
  let found = {};
  if (searches) {
    const data = JSON.parse(readFileSync(cache(label.id), 'utf8'));
    if (
      data.id !== label.id ||
      !isDeepStrictEqual(data.requests, requests) ||
      !isDeepStrictEqual(Object.keys(data.found), Object.keys(requests))
    )
      throw Error('Sai quan sát ' + label.id);
    found = data.found;
  }
  const clip = {
    ...label,
    samples: rows.length,
    searches,
    found: Object.values(found).filter(Boolean).length,
  };
  for (const k of ['baseline', 'timing', 'current']) clip[k] = { alerts: [], added: [] };
  for (const [i, r] of rows.entries()) {
    const t = i / 5,
      end = i === rows.length - 1;
    const frame = { ...r, bodies: r.local ? [...r.bodies, r.local] : r.bodies };
    const raw = people.step(t, frame, end);
    for (const e of raw.events) if (e.kind === 'fall') replay.push([t, e.mode, e.person ?? null]);
    const base = border.step(t, recovery.step(t, raw, frame, end), frame.motion);
    for (const [key, result] of Object.entries({
      baseline: base,
      timing: hold.step(t, base, r.motion),
      current: full.step(t, base, r.motion, found[i]),
    })) {
      if (key === 'current') inspect?.(t, result, frame.selected, frame);
      for (const e of result.events)
        if (e.kind === 'fall') {
          if (e.at !== t) throw Error('Sai mốc báo.');
          if (clip[key].alerts.at(-1) !== t) clip[key].alerts.push(t);
          if (e.mode === 'axisReturn') clip[key].added.push(t);
        }
    }
  }
  if (live && !isDeepStrictEqual(live, replay)) throw Error('Sai lịch sử gốc ' + label.id);
  return clip;
}
export function results(group) {
  const clips = records(group, evaluate);
  if (!clips.length) throw Error('Thiếu dữ liệu');
  const sum = (k) => clips.reduce((n, c) => n + c[k], 0);
  const report = {
    count: clips.length,
    samples: sum('samples'),
    searches: sum('searches'),
    found: sum('found'),
  };
  for (const key of ['baseline', 'timing', 'current']) {
    report[key] = summarize(clips, key);
    report[key].short = summarize(clips.filter(shortFall), key).groups;
  }
  report.changes = clips
    .filter((c) => c.current.added.length || c.timing.added.length)
    .map(({ id, interval, fall, baseline, timing, current }) => ({
      id,
      interval,
      fall,
      baseline,
      timing,
      current,
    }));
  return report;
}
if (import.meta.main) {
  const sets = process.argv.slice(2);
  console.log(
    JSON.stringify(Object.fromEntries((sets.length ? sets : known).map((k) => [k, results(k)]))),
  );
}
