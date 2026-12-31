import { readFileSync } from 'node:fs';
import { PeopleMonitor } from '../src/core/people.js';
import { RecoveryRule } from '../src/core/relink.js';
import { BorderRule } from '../src/core/border.js';
import { groups, originals } from './people-samples.js';
import { historic } from './report-recovery.js';
import { manifest } from './people-study.js';
import { additional, later } from './edge-study.js';
import { shortFall } from './report-seat.js';
import { summarize } from './report-stability.js';
export const known = [...groups, 't2', 't3'];
export function measure(label, rows, live) {
  const people = new PeopleMonitor(),
    recovery = new RecoveryRule(),
    border = new BorderRule(),
    replay = [];
  const clip = {
    ...label,
    samples: rows.length,
    baseline: { alerts: [] },
    current: { alerts: [] },
    added: [],
  };
  for (const [i, row] of rows.entries()) {
    const t = i / 5,
      end = i === rows.length - 1;
    const frame = { ...row, bodies: row.local ? [...row.bodies, row.local] : row.bodies };
    const raw = people.step(t, frame, end);
    for (const e of raw.events) if (e.kind === 'fall') replay.push([t, e.mode, e.person ?? null]);
    const baseline = recovery.step(t, raw, frame, end);
    const current = border.step(t, baseline, frame.motion);
    for (const [k, p] of Object.entries({ baseline, current })) {
      for (const e of p.events)
        if (e.kind === 'fall') {
          if (e.at !== t) throw Error('Sai thời điểm.');
          if (clip[k].alerts.at(-1) !== t) clip[k].alerts.push(t);
          if (e.mode === 'border') clip.added.push(t);
        }
    }
  }
  if (live && JSON.stringify(live) !== JSON.stringify(replay))
    throw Error('Sai đối chứng ' + label.id);
  return clip;
}
export function results(group) {
  let clips,
    missing = [];
  if (groups.includes(group)) clips = Array.from(originals(group), (x) => historic(x, measure));
  else {
    const set = later.includes(group) ? additional(group) : manifest(Number(group[1]));
    missing = set.missing;
    clips = set.clips.map(({ files, ...label }) => {
      const data = JSON.parse(readFileSync('runs/v12/direct/' + label.id + '.json', 'utf8'));
      if (data.id !== label.id || data.rows.length !== 50 || !Array.isArray(data.live))
        throw Error('Sai dữ liệu.');
      return measure({ ...label, rate: 5, duration: 10 }, data.rows, data.live);
    });
  }
  if (!clips.length) throw Error('Thiếu dữ liệu ' + group);
  const out = {
    count: clips.length,
    samples: clips.reduce((n, c) => n + c.samples, 0),
    missing,
    changes: [],
  };
  for (const k of ['baseline', 'current']) {
    out[k] = summarize(clips, k);
    out[k].short = summarize(clips.filter(shortFall), k).groups;
  }
  for (const c of clips)
    if (c.added.length)
      out.changes.push({
        id: c.id,
        interval: c.interval,
        fall: c.fall,
        before: c.baseline.alerts,
        after: c.current.alerts,
      });
  return out;
}
if (import.meta.main) {
  const sets = process.argv.slice(2);
  console.log(
    JSON.stringify(Object.fromEntries((sets.length ? sets : known).map((k) => [k, results(k)]))),
  );
}
