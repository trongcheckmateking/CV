import { existsSync, readFileSync } from 'node:fs';
import { jobs, nameOf, pathOf, ratesFor } from './knee-samples.js';
import { localize } from './compare-focus.js';
import { summarize } from './report-stability.js';
import { KneeRule } from '../src/core/knee.js';

export function replayKnee({ rate, rows, duration }, options) {
  if (![3, 5, 8].includes(rate) || !rows.length || rows.length !== Math.ceil(duration * rate))
    throw Error('Sai số mẫu.');
  const rule = options ? new KneeRule(options) : null;
  const alerts = [],
    modes = [],
    held = [],
    cleared = [],
    released = [];
  for (let i = 0; i < rows.length; i++) {
    const t = i / rate,
      r = rows[i],
      pending = rule?.pending;
    const events = rule ? rule.step(t, r, i === rows.length - 1) : r.events;
    if (rule?.pending && !pending) held.push(t);
    if (pending && !rule.pending) {
      const pair = [pending.event.at, t];
      if (rule.cleared != null) cleared.push(pair);
      else released.push(pair);
    }
    for (const e of events)
      if (e.kind === 'fall') {
        if (Math.abs(e.at - t) > 1e-6) throw Error('Sai mốc báo.');
        alerts.push(e.at);
        modes.push(e.mode);
      }
  }
  if (rule?.pending) throw Error('Còn báo chờ sau khi hết video.');
  return { alerts, modes, held, cleared, released };
}

export function validate(set, job, records) {
  const rates = ratesFor(set);
  if (records.length !== (job.id ? 1 : 2) * rates.length) throw Error('Thiếu góc hoặc nhịp.');
  for (const [i, r] of records.entries()) {
    const camera = Math.floor(i / rates.length) + 1;
    if (
      r.rate !== rates[i % rates.length] ||
      (job.id
        ? r.id !== job.id ||
          r.fall !== job.fall ||
          r.camera !== job.camera ||
          r.subject !== job.subject ||
          r.activity !== job.activity ||
          JSON.stringify(r.windows) !== JSON.stringify(job.windows)
        : r.id !== 'up-' + nameOf(job) + '-c' + camera ||
          r.subject !== job.subject ||
          r.activity !== job.activity ||
          r.camera !== camera ||
          r.fall !== job.activity <= 5 ||
          r.duration !== 10)
    )
      throw Error('Sai dữ liệu của ' + nameOf(job));
  }
  if (!job.id && JSON.stringify(records[0].interval) !== JSON.stringify(records[1].interval))
    throw Error('Lệch nhãn thời gian.');
}
const policies = {
  baseline: null,
  knees: { squats: false },
  squats: { knees: false },
  current: {},
};
export function evaluate(set) {
  const clips = [],
    missing = [],
    changes = [],
    zones = {};
  const stats = { samples: 0, missing: 0, resets: 0, distinct: 0, maxErrorMs: 0 };
  for (const job of jobs(set)) {
    const path = pathOf(set, job);
    if (set === 'new' && !existsSync(path)) {
      missing.push(nameOf(job));
      continue;
    }
    const records = JSON.parse(readFileSync(path, 'utf8'));
    validate(set, job, records);
    for (const record of records) {
      const { rows, ...r } = record;
      stats.samples += rows.length;
      stats.missing += rows.filter((x) => !x.body).length;
      stats.resets += rows.filter((x) => x.reset).length;
      stats.distinct += r.distinct ?? 0;
      stats.maxErrorMs = Math.max(stats.maxErrorMs, r.maxErrorMs ?? 0);
      if (set === 'dev' && r.camera === 2 && r.fall) {
        const out = localize(
          r.subject,
          r.activity,
          [3, 6, 9, 12, 15, 20].map((i) => rows[i].body),
        );
        for (const [k, v] of Object.entries(out)) zones[k] = (zones[k] ?? 0) + v;
      }
      for (const [k, opt] of Object.entries(policies)) r[k] = replayKnee(record, opt);
      if (
        r.current.held.length ||
        String(r.current.alerts) !== String(r.baseline.alerts) ||
        String(r.current.modes) !== String(r.baseline.modes)
      )
        changes.push({
          id: r.id,
          rate: r.rate,
          before: r.baseline.alerts,
          original: r.baseline.modes,
          ...r.current,
        });
      clips.push(r);
    }
  }
  if (!clips.length) throw Error('Chưa có mẫu.');
  const result = { set, missing, changes, zones, stats };
  for (const key of Object.keys(policies)) result[key] = summarize(clips, key, set !== 'rates');
  return result;
}
if (import.meta.main) console.log(JSON.stringify(evaluate(process.argv[2] ?? 'dev')));
