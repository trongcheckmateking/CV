// A trial, not a video frame, is the sampling unit. Never pool synchronized cameras.
import { readFile } from 'node:fs/promises';
import { scoreAlerts } from './mcf-labels.js';

export const variants = ['v04', 'single', 'v05'];
export function summarizePairs(rows, version, pass = 0) {
  if ((!['v06', 'v07'].includes(version) && !variants.includes(version)) || ![0, 1].includes(pass))
    throw Error('Sai phiên bản hoặc lượt.');
  const pairs = { falls: [0, 0, 0, 0], activities: [0, 0, 0, 0] };
  const views = [1, 2].map((camera) => ({
    camera,
    tp: 0,
    fn: 0,
    fp: 0,
    tn: 0,
    extras: 0,
    timed: { tp: 0, fp: 0, fn: 0 },
    strict: { tp: 0, fp: 0, fn: 0 },
    unscored: 0,
    changedDecision: 0,
    changedTimes: 0,
    changedMode: 0,
  }));
  const seen = new Set();
  const grouped = new Map();
  for (const row of rows) {
    const { subject, activity, camera, id, fall, interval, runs } = row;
    const key = 'up-s' + subject + '-a' + activity;
    if (
      ![11, 12].includes(subject) ||
      !Number.isInteger(activity) ||
      activity < 1 ||
      activity > 11 ||
      ![1, 2].includes(camera) ||
      id !== key + '-c' + camera ||
      seen.has(id) ||
      fall !== activity <= 5 ||
      runs.length !== 2 ||
      runs.some(
        (r) =>
          r.samples !== 50 ||
          r.duration !== 10 ||
          !Array.isArray(r[version]) ||
          r[version].some((e) => !Number.isFinite(e.at) || e.at < 0 || e.at >= 10 || !e.mode),
      ) ||
      (interval !== null &&
        (!fall ||
          !Number.isFinite(interval.start) ||
          !Number.isFinite(interval.end) ||
          interval.start < 0 ||
          interval.end < interval.start ||
          interval.end >= 10))
    )
      throw Error('Kết quả trùng hoặc sai dữ liệu của ' + id);
    seen.add(id);
    const pair = grouped.get(key) ?? { interval, fall, mask: 0 };
    if (JSON.stringify(interval) !== JSON.stringify(pair.interval))
      throw Error('Khác nhãn giữa hai góc.');
    grouped.set(key, pair);
    const v = views[camera - 1];
    const [a, b] = runs.map((r) => r[version]);
    if (Boolean(a.length) !== Boolean(b.length)) v.changedDecision++;
    if (JSON.stringify(a.map((e) => e.at)) !== JSON.stringify(b.map((e) => e.at))) v.changedTimes++;
    if (JSON.stringify(a.map((e) => e.mode)) !== JSON.stringify(b.map((e) => e.mode)))
      v.changedMode++;
    const times = runs[pass][version].map((e) => e.at);
    if (times.length) pair.mask |= camera;
    v[fall ? (times.length ? 'tp' : 'fn') : times.length ? 'fp' : 'tn']++;
    v.extras += Math.max(times.length - 1, 0);
    if (fall && !interval) {
      v.unscored++;
      continue;
    }
    const timed = scoreAlerts(fall ? [interval] : [], times);
    const tp = Number(fall && times.some((t) => interval.start <= t && t <= interval.end));
    const strict = { tp, fp: times.length - tp, fn: Number(fall) - tp };
    for (const k of ['tp', 'fp', 'fn']) {
      v.timed[k] += timed[k];
      v.strict[k] += strict[k];
    }
  }
  if (seen.size !== 44 || grouped.size !== 22) throw Error('Cần đủ 22 cặp, 44 video.');
  for (const { fall, mask } of grouped.values()) pairs[fall ? 'falls' : 'activities'][mask]++;
  return { version, pass: pass + 1, views, pairs };
}

if (import.meta.main) {
  const rows = [];
  for (const subject of [11, 12])
    for (let a = 1; a <= 11; a++)
      for (const c of [1, 2]) {
        const filename = 'runs/paired/up-s' + subject + '-a' + a + '-c' + c + '.json';
        rows.push(JSON.parse(await readFile(filename, 'utf8')));
      }
  console.log('Thứ tự cặp · không góc nào, chỉ góc 1, chỉ góc 2, cả hai');
  for (const v of variants)
    for (const pass of [0, 1]) console.log(JSON.stringify(summarizePairs(rows, v, pass)));
}
