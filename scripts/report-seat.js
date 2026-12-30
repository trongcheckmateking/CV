// Read only local traces. No labels or metadata are passed to either detector.
import { readFileSync, existsSync } from 'node:fs';
import { KneeRule } from '../src/core/knee.js';
import { SeatRule } from '../src/core/seat.js';
import { jobs, nameOf, pathOf } from './knee-samples.js';
import { seatJobs, seatRates } from './seat-samples.js';
import { validate } from './report-knee.js';
import { score, summarize } from './report-stability.js';
const policies = { baseline: null, seat: { rapid: false }, rapid: { seat: false }, current: {} };
const omitted = new Set(['s6-a9', 's7-a1', 's7-a4', 's7-a5', 's7-a6', 's7-a7', 's7-a8', 's8-a9']);

export function replaySeat({ rate, rows, duration }, options) {
  if (![3, 5, 8].includes(rate) || !rows.length || rows.length !== Math.ceil(rate * duration))
    throw Error('Sai số mẫu.');
  const knee = new KneeRule(),
    seat = options ? new SeatRule(options) : null;
  const alerts = [],
    modes = [],
    held = [],
    cleared = [],
    released = [];
  for (const [i, row] of rows.entries()) {
    const t = i / rate,
      pending = knee.pending;
    const events = knee.step(t, row, i === rows.length - 1);
    if (!pending && knee.pending) held.push(t);
    if (pending && !knee.pending)
      (knee.cleared != null ? cleared : released).push([pending.event.at, t]);
    const next = seat
      ? seat.step(t, { ...row, events, pending: !!knee.pending, cleared: knee.cleared != null })
      : events;
    for (const e of next)
      if (e.kind === 'fall') {
        if (e.at !== t) throw Error('Không được lùi mốc xác nhận.');
        alerts.push(e.at);
        modes.push(e.mode);
      }
  }
  if (knee.pending) throw Error('Còn báo đang chờ.');
  return { alerts, modes, held, cleared, released };
}

export function shortFall({ interval, fall }) {
  return !!(
    fall &&
    interval &&
    interval.end >= interval.start &&
    interval.end - interval.start <= 1 + 1e-9
  );
}

export function evaluateSeat(set) {
  const extended = ['unseen', 'fitness', 'double', 'cadence'].includes(set);
  const all = extended ? seatJobs(set) : jobs(set);
  const clips = [],
    missing = [],
    changes = [];
  let samples = 0,
    distinct = 0,
    maxErrorMs = 0;
  for (const job of all) {
    const name = nameOf(job);
    const path = extended ? 'runs/v11/' + set + '/' + name + '.json' : pathOf(set, job);
    if (set === 'new' && omitted.has(name)) {
      missing.push(name);
      continue;
    }
    if (!existsSync(path)) throw Error('Chưa đủ dữ liệu ' + name);
    const records = JSON.parse(readFileSync(path, 'utf8'));
    validate(set, job, records, extended ? seatRates(set) : undefined);
    for (const record of records) {
      const { rows, ...r } = record;
      if (['double', 'cadence'].includes(set)) {
        const divisor = set === 'double' ? 2 : 1;
        if (
          r.duration !== 10 / divisor ||
          (r.fall &&
            (!r.interval ||
              r.interval.start !== job.interval.start / divisor ||
              r.interval.end !== job.interval.end / divisor))
        )
          throw Error('Sai nhịp hoặc mốc nhãn.');
      }
      samples += rows.length;
      if (set === 'unseen') {
        distinct += r.distinct;
        maxErrorMs = Math.max(maxErrorMs, r.maxErrorMs);
      }
      for (const [key, opt] of Object.entries(policies)) r[key] = replaySeat(record, opt);
      if (
        String(r.baseline.alerts) !== String(r.current.alerts) ||
        String(r.baseline.modes) !== String(r.current.modes)
      )
        changes.push({
          id: r.id,
          rate: r.rate,
          before: r.baseline.alerts,
          after: r.current.alerts,
          modes: r.current.modes,
          interval: r.interval,
          fall: r.fall,
        });
      clips.push(r);
    }
  }
  const result = { set, missing, changes, stats: { samples, distinct, maxErrorMs } };
  for (const key of Object.keys(policies)) {
    const summary = summarize(clips, key, set !== 'rates');
    const timed = clips.filter((r) => r.interval);
    const short = clips.filter(shortFall);
    const strict = timed.map((r) => ({
      ...r,
      [key]: { alerts: r[key].alerts.filter((t) => t >= r.interval.start && t <= r.interval.end) },
    }));
    summary.short = summarize(short, key, set !== 'rates').groups;
    summary.strictJoint = summarize(strict, key, set !== 'rates').joint;
    summary.shortCases = short.map((r) => ({
      id: r.id,
      rate: r.rate,
      interval: r.interval,
      alerts: r[key].alerts,
      strict: score(r, r[key]).counts.strict,
    }));
    summary.pending = Object.fromEntries(
      ['held', 'cleared', 'released'].map((k) => [
        k,
        clips.reduce((a, r) => a + r[key][k].length, 0),
      ]),
    );
    result[key] = summary;
  }
  return result;
}
if (import.meta.main) console.log(JSON.stringify(evaluateSeat(process.argv[2] ?? 'dev')));
