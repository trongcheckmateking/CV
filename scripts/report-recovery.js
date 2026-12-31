import { readFileSync } from 'node:fs';
import { PeopleMonitor } from '../src/core/people.js';
import { RelinkRule, RecoveryRule } from '../src/core/relink.js';
import { ReturnRule } from '../src/core/return.js';
import { groups, originals, folder } from './people-samples.js';
import { extend } from './report-people.js';
import { replaySeat, shortFall } from './report-seat.js';
import { manifest } from './people-study.js';
import { summarize } from './report-stability.js';

const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
export const variants = ['baseline', 'pickup', 'relink', 'current'];
export function evaluate(label, rows, live) {
  const monitor = new PeopleMonitor(),
    pickup = new ReturnRule(),
    relink = new RelinkRule(),
    recovery = new RecoveryRule();
  const stats = { samples: rows.length, held: 0, cleared: 0, delayed: 0, relinked: 0, landing: 0 };
  const clip = { ...label, stats },
    replay = [],
    waits = [];
  for (const k of variants) clip[k] = { alerts: [], modes: [], duplicates: 0 };
  for (const [i, row] of rows.entries()) {
    const t = i / 5,
      end = i === rows.length - 1;
    const frame = { ...row, bodies: row.local ? [...row.bodies, row.local] : row.bodies };
    const baseline = monitor.step(t, frame, end);
    const current = recovery.step(t, baseline, frame, end);
    const passes = {
      baseline,
      pickup: pickup.step(t, baseline, frame.selected, end),
      relink: relink.step(t, baseline, frame.motion),
      current,
    };
    if (end && (current.waiting || passes.pickup.waiting)) throw Error('Còn cảnh báo chờ.');
    stats.held += current.held.length;
    stats.cleared += current.cleared.length;
    stats.relinked += current.relinked;
    for (const [k, pass] of Object.entries(passes))
      for (const e of pass.events) {
        if (e.kind !== 'fall') continue;
        if (e.at !== t) throw Error('Sai mốc báo.');
        if (k === 'baseline') replay.push([t, e.mode, e.person ?? null]);
        if (k === 'current') {
          if (e.mode === 'landing') stats.landing++;
          if (e.delayedFrom != null) {
            stats.delayed++;
            waits.push(t - e.delayedFrom);
          }
        }
        if (clip[k].alerts.at(-1) === t) {
          clip[k].duplicates++;
          continue;
        }
        clip[k].alerts.push(t);
        clip[k].modes.push(e.mode);
      }
  }
  if (live && JSON.stringify(replay) !== JSON.stringify(live))
    throw Error('Sai đối chứng ' + label.id);
  return { ...clip, waits };
}
export function historic(record, run = evaluate) {
  const { rows, ...label } = record;
  const o = read(folder + record.id + '.json');
  if (o.id !== label.id || o.samples !== rows.length || label.rate !== 5) throw Error('Sai mẫu.');
  const seat = replaySeat(record, {});
  return run(
    label,
    rows.map((row, i) => {
      const j = seat.alerts.indexOf(i / 5);
      return {
        ...extend(row, o.frames[i]),
        selected: row.body,
        motion: row.motion,
        shape: row.shape,
        events: j < 0 ? [] : [{ kind: 'fall', at: i / 5, mode: seat.modes[j] }],
      };
    }),
  );
}
export function results(set) {
  const out = { stats: {}, changes: [], waits: [] };
  let clips;
  if (['t2', 't3'].includes(set)) {
    const trial = manifest(Number(set[1]));
    out.missing = trial.missing;
    clips = trial.clips.map(({ files, ...label }) => {
      const data = read('runs/v12/direct/' + label.id + '.json');
      if (data.id !== label.id || data.rows.length !== 50 || !Array.isArray(data.live))
        throw Error('Sai đoạn video.');
      return evaluate({ ...label, rate: 5, duration: 10 }, data.rows, data.live);
    });
  } else clips = Array.from(originals(set), historic);
  if (!clips.length) throw Error('Không có dữ liệu.');
  out.count = clips.length;
  for (const c of clips) {
    for (const [key, n] of Object.entries(c.stats)) out.stats[key] = (out.stats[key] ?? 0) + n;
    out.waits.push(...c.waits);
    if (variants.some((k) => String(c[k].alerts) !== String(c.baseline.alerts)))
      out.changes.push({
        id: c.id,
        interval: c.interval,
        fall: c.fall,
        before: c.baseline.alerts,
        after: c.current.alerts,
        modes: c.current.modes,
      });
  }
  for (const k of variants) {
    const q = summarize(clips, k);
    q.short = summarize(clips.filter(shortFall), k).groups;
    q.simultaneous = clips.reduce((n, c) => n + c[k].duplicates, 0);
    out[k] = q;
  }
  return out;
}
if (import.meta.main) {
  const keys = process.argv.slice(2);
  console.log(
    JSON.stringify(
      Object.fromEntries(
        (keys.length ? keys : [...groups, 't2', 't3']).map((k) => [k, results(k)]),
      ),
    ),
  );
}
