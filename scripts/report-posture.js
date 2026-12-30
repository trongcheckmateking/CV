// Event-level and clip-level scoring are intentionally distinct. No labels
// are passed into the temporal policy. All alternatives share one decode.
import { readFileSync } from 'node:fs';
import { PostureRule } from '../src/core/posture.js';
import { localize } from './compare-focus.js';
import { cohort } from './posture-samples.js';
import { matchAlerts } from './mcf-labels.js';

const policies = { v07: null, knees: { pickup: false }, pickup: { knees: false }, v08: {} };
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
export function replay(trace, options) {
  const { duration, rate, rows } = trace;
  if (
    ![3, 5, 8].includes(rate) ||
    !Number.isFinite(duration) ||
    duration <= 0 ||
    rows.length !== Math.ceil(duration * rate)
  )
    throw Error('Thiếu mẫu hoặc sai nhịp.');
  const rule = options ? new PostureRule(options) : null;
  const alerts = [],
    waits = [];
  let review = 0;
  for (const [i, row] of rows.entries()) {
    if (row.events.some((e) => e.kind === 'fall' && e.at !== i / rate))
      throw Error('Sai mốc cảnh báo đầu vào.');
    const pending = rule?.pending;
    const events = rule ? rule.step(i / rate, row, i === rows.length - 1) : row.events;
    if (pending && !rule.pending)
      waits.push({
        seconds: +(i / rate - pending.event.at).toFixed(4),
        returned: !events.some((e) => e.kind === 'fall'),
      });
    for (const e of events) {
      if (e.kind === 'review') review++;
      if (e.kind !== 'fall') continue;
      if (e.at !== i / rate) throw Error('Sai mốc xác nhận.');
      alerts.push(e.at);
    }
  }
  if (rule?.pending) throw Error('Còn sự kiện chờ sau cuối video.');
  return { alerts, review, waits };
}

export function scorePosture(clip, alerts) {
  if (clip.windows || clip.interval) {
    const windows = clip.windows ?? [clip.interval];
    const { matches, extra } = matchAlerts(windows, alerts);
    const timed = matches.filter((t) => t !== null).length;
    const strict = windows.filter((w) => alerts.some((t) => t >= w.start && t <= w.end)).length;
    return { timed, strict, miss: windows.length - timed, extra: extra.length };
  }
  return {};
}

function add(group, counts) {
  for (const [k, n] of Object.entries(counts)) group[k] = (group[k] ?? 0) + n;
}
export function tally(clips, name) {
  const groups = {},
    pairs = new Map(),
    waits = [];
  for (const { clip, runs } of clips) {
    const { alerts, review, waits: durations } = runs[name];
    const { id, camera, subject, activity, fall } = clip;
    waits.push(...durations);
    const key = camera ? 'c' + camera : id.startsWith('up-') ? id.split('-')[1] : 'urfd';
    const group = (groups[key] ??= {});
    add(group, { videos: 1, alerts: alerts.length, review, ...scorePosture(clip, alerts) });
    if (clip.windows) continue;
    const hit = alerts.length > 0;
    add(group, {
      tp: +(fall && hit),
      fn: +(fall && !hit),
      fp: +(!fall && hit),
      tn: +(!fall && !hit),
    });
    if (camera) {
      if (!fall) add(group, { extra: alerts.length });
      const action = subject + '-' + activity;
      pairs.set(action, (pairs.get(action) ?? 0) | (hit ? camera : 0));
    }
  }
  const joint = {};
  for (const [id, mask] of pairs) {
    const key = Number(id.split('-')[1]) <= 5 ? 'fall' : 'adl';
    (joint[key] ??= [0, 0, 0, 0])[mask]++;
  }
  return { groups, joint, waits };
}

function markers(trace, clip) {
  const positions = [3, 6, 9, 12, 15, 20].map((i) => {
    const { body } = trace.rows[i];
    return body ? { x: body.x / trace.aspect, y: body.y } : null;
  });
  return localize(clip.subject, clip.activity, positions);
}
export function report(set, rate, mode) {
  const liveZones = {};
  const zones = {},
    differences = [],
    changes = [];
  let frames = 0,
    seconds = 0;
  const clips = cohort(set).map((clip) => {
    const { id, camera, fall } = clip;
    const trace = read('runs/v08/' + rate + '/' + id + '.json');
    if (trace.id !== id || trace.rate !== rate) throw Error('Sai tệp ' + id);
    frames += trace.rows.length;
    seconds += trace.duration;
    const runs = Object.fromEntries(
      Object.entries(policies).map(([k, o]) => [k, replay(trace, o)]),
    );
    const audit = camera === 2 && fall && rate === 5;
    if (audit) add(zones, markers(trace, clip));
    const before = runs.v07.alerts,
      after = runs.v08.alerts;
    if (String(before) !== String(after)) changes.push({ id, before, after });
    if (mode === 'live') {
      const current = read('runs/v08/live/' + rate + '/' + id + '.json');
      if (current.id !== id || current.rate !== rate || current.duration !== trace.duration)
        throw Error('Sai lượt chạy lại ' + id);
      if (audit) add(liveZones, markers(current, clip));
      runs.live = replay(current, null);
      if (String(after) !== String(runs.live.alerts))
        differences.push({ id, expected: after, observed: runs.live.alerts });
    }
    if (mode === 'ui') {
      const observed = read('runs/v08/ui/' + id + '.json');
      const expected = [before, after].map((a) => ({ count: a.length, first: a[0] ?? null }));
      if (JSON.stringify(observed) !== JSON.stringify(expected))
        differences.push({ id, expected, observed });
    }
    return { clip, runs };
  });
  return {
    set,
    rate,
    frames,
    seconds: +seconds.toFixed(3),
    zones,
    changes,
    live:
      mode === 'live'
        ? { zones: liveZones, compared: clips.length, differences, ...tally(clips, 'live') }
        : undefined,
    ui: mode === 'ui' ? { compared: clips.length, differences } : undefined,
    ...Object.fromEntries(Object.keys(policies).map((k) => [k, tally(clips, k)])),
  };
}
if (import.meta.main) {
  const [set = 'up', arg] = process.argv.slice(2);
  if (arg && arg !== 'live' && !(set === 'up' && arg === 'ui'))
    throw Error('Chọn live hoặc up ui.');
  for (const rate of set === 'rates' ? [3, 8] : [5])
    console.log(JSON.stringify(report(set, rate, arg)));
}
