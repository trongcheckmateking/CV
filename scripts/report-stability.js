import { readFileSync, existsSync } from 'node:fs';
import { inputs } from './stability-study.js';
import { matchAlerts } from './mcf-labels.js';
import { replay } from './report-posture.js';

const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
function add(table, key, values) {
  const out = (table[key] ??= {});
  for (const [k, v] of Object.entries(values)) out[k] = (out[k] ?? 0) + v;
}
export function score(row, pass) {
  const { fall, interval, windows } = row,
    { alerts } = pass;
  if (
    !alerts.every(
      (at, i) => Number.isFinite(at) && at >= 0 && at < row.duration && (!i || at > alerts[i - 1]),
    )
  )
    throw Error('Sai danh sách mốc báo.');
  const hit = alerts.length > 0;
  const counts = { clips: 1, reports: alerts.length };
  if (!windows) {
    Object.assign(counts, {
      tp: +(hit && fall),
      fp: +(hit && !fall),
      tn: +(!hit && !fall),
      fn: +(!hit && fall),
    });
    if (fall && !interval) return { counts, delay: [] };
  }
  const labels = windows ?? (interval ? [interval] : []);
  const { matches, extra } = matchAlerts(labels, alerts);
  const delay = matches.flatMap((t, i) => (t === null ? [] : [+(t - labels[i].end).toFixed(6)]));
  Object.assign(counts, {
    timed: delay.length,
    strict: labels.filter((w) => alerts.some((t) => t >= w.start && t <= w.end)).length,
    miss: labels.length - delay.length,
    extra: extra.length,
  });
  return { counts, delay };
}

export function summarize(rows, key, paired = true) {
  const groups = {},
    subjects = {},
    activities = {},
    joint = {},
    pairs = new Map(),
    delay = {};
  for (const row of rows) {
    const { camera, subject, activity, id, fall, rate } = row;
    const group =
      rate +
      '-' +
      (row.windows
        ? 'm' + camera
        : camera
          ? 'c' + camera
          : id.startsWith('up-')
            ? id.split('-')[1]
            : id.startsWith('squat-')
              ? 'squat'
              : 'urfd');
    const result = score(row, row[key]);
    add(groups, group, result.counts);
    if (result.delay.length) (delay[group] ??= []).push(...result.delay);
    if (!subject || !camera) continue;
    add(subjects, group + '-s' + subject, result.counts);
    add(activities, group + '-a' + activity, result.counts);
    if (!paired) continue;
    const action = [rate, subject, activity, row.trial].join('-');
    const pair = pairs.get(action) ?? { seen: 0, hit: 0, fall, rate };
    if (pair.seen & camera || pair.fall !== fall) throw Error('Sai cặp.');
    pair.seen |= camera;
    if (row[key].alerts.length) pair.hit |= camera;
    pairs.set(action, pair);
  }
  for (const p of pairs.values()) {
    if (p.seen !== 3) throw Error('Thiếu góc.');
    const k = p.rate + '-' + (p.fall ? 'fall' : 'adl');
    (joint[k] ??= [0, 0, 0, 0])[p.hit]++;
  }
  return { groups, subjects, activities, joint, delay };
}

export function report(set) {
  const rows = [],
    missing = [],
    changes = [],
    stats = {};
  for (const job of inputs(set)) {
    const name = job.id ?? 's' + job.subject + '-a' + job.activity;
    const path = 'runs/v09/' + set + '/' + name + '.json';
    if (!existsSync(path) && set === 'new') {
      missing.push(name);
      continue;
    }
    const data = read(path);
    if (data.length !== (set === 'new' ? 2 : set === 'rates' ? 3 : 1))
      throw Error('Thiếu kết quả ' + name);
    for (const [index, r] of data.entries()) {
      if (
        set === 'new' &&
        (r.subject !== job.subject ||
          r.activity !== job.activity ||
          r.camera !== index + 1 ||
          r.fall !== job.activity <= 5 ||
          r.id !== 'up-' + name + '-c' + r.camera)
      )
        throw Error('Sai nhãn ' + name);
      if (
        (job.id && job.id !== r.id) ||
        r.rate !== (set === 'rates' ? [3, 5, 8][index] : 5) ||
        r.samples !== Math.ceil(r.duration * r.rate)
      )
        throw Error('Sai mẫu ' + name);
      if (set === 'dev') {
        const old = read('runs/v08/5/' + r.id + '.json');
        if (old.id !== r.id || old.rate !== 5 || old.duration !== r.duration)
          throw Error('Sai đối chứng ' + r.id);
        r.baseline = replay(old, {});
      }
      add(stats, 'samples', {
        total: r.samples,
        resets: r.current.resets,
        missing: r.current.missing,
        review: r.current.review,
        cleared: r.current.cleared.length,
      });
      if (r.zones) add(stats, 'zones', r.zones);
      if (String(r.baseline.alerts) !== String(r.current.alerts))
        changes.push({
          id: r.id,
          rate: r.rate,
          before: r.baseline.alerts,
          after: r.current.alerts,
          previous: r.current.previous,
        });
      rows.push(r);
    }
  }
  const results = { set, missing, changes, stats };
  for (const k of ['baseline', 'current']) results[k] = summarize(rows, k, set !== 'rates');
  return results;
}
if (import.meta.main) console.log(JSON.stringify(report(process.argv[2] ?? 'dev')));
