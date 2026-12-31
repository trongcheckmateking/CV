import { records, known } from './descent-study.js';
import { Tracks, uniqueBodies, features, score } from '../src/core/sequence.js';
import { readFileSync, writeFileSync } from 'node:fs';
const target = 'src/core/sequence-model.json';
export function samples(split) {
  const byId = new Map();
  for (const group of [...known, 'third', 'margin'])
    records(group, (l, rows) => {
      if (!/^up-s\d+-a\d+-c[12](-t[23])?$/.test(l.id)) return;
      const part = l.subject >= 15 ? 'test' : l.subject >= 2 && l.subject <= 9 ? 'train' : 'dev';
      if (split !== part || byId.has(l.id)) return;
      if (rows.length !== 50 || l.rate !== 5 || !l.subject) throw Error('Sai chuỗi ' + l.id);
      const tracker = new Tracks(),
        observations = [];
      rows.forEach((r, i) => {
        const t = i / 5;
        for (const p of tracker.step(t, uniqueBodies(r.bodies, 1))) {
          const x = features(p.hist);
          if (x)
            observations.push({
              x,
              t,
              id: p.id,
              hit: !!l.fall && t >= l.interval.start && t <= l.interval.end,
            });
        }
      });
      byId.set(l.id, { ...l, observations });
    });
  return [...byId.values()];
}
function fit(clips) {
  const rows = clips.flatMap((q) => q.observations),
    pos = rows.filter((r) => r.hit).length;
  if (!pos || pos === rows.length) throw Error('Thiếu lớp huấn luyện');
  const model = { bias: 0, weights: rows[0].x.map(() => 0) };
  for (let k = 0; k < 800; k++) {
    const g = model.weights.map((w) => 0.004 * w);
    let gb = 0;
    for (const { x, hit } of rows) {
      const e = ((score(x, model) - Number(hit)) * 0.5) / (hit ? pos : rows.length - pos);
      gb += e;
      for (let j = 0; j < x.length; j++) g[j] += x[j] * e;
    }
    model.bias -= 0.22 * gb;
    for (let j = 0; j < g.length; j++) model.weights[j] -= 0.22 * g[j];
  }
  return model;
}
function report(clips, model) {
  let tp = 0,
    fp = 0,
    fn = 0,
    negative = 0,
    alarms = 0,
    delays = [];
  for (const c of clips) {
    let hit = false,
      raised = false;
    const last = new Map();
    for (const r of c.observations) {
      if (score(r.x, model) < model.threshold || r.t - (last.get(r.id) ?? -Infinity) < 3) continue;
      last.set(r.id, r.t);
      alarms++;
      raised = true;
      if (r.hit && !hit) {
        tp++;
        hit = true;
        delays.push(r.t - c.interval.start);
      } else fp++;
    }
    if (!hit && c.fall) fn++;
    if (!c.fall && raised) negative++;
  }
  const precision = tp / Math.max(1, tp + fp),
    recall = tp / Math.max(1, tp + fn);
  return {
    n: clips.length,
    falls: tp + fn,
    tp,
    fp,
    fn,
    negative,
    alarms,
    precision,
    recall,
    f1: (2 * tp) / Math.max(1, 2 * tp + fp + fn),
    p95: delays.sort((a, b) => a - b)[Math.ceil(delays.length * 0.95) - 1],
  };
}
if (import.meta.main) {
  const action = process.argv[2];
  if (action === 'fit') {
    const training = samples('train'),
      dev = samples('dev');
    const model = fit(training);
    const grid = Array.from({ length: 90 }, (_, i) => {
      const threshold = (i + 10) / 100;
      return { threshold, ...report(dev, { ...model, threshold }) };
    });
    grid.sort((a, b) => b.f1 - a.f1 || a.fp - b.fp || b.threshold - a.threshold);
    model.threshold = grid[0].threshold;
    writeFileSync(target, JSON.stringify(model, null, 2) + '\n');
    console.log(JSON.stringify({ training: report(training, model), dev: grid[0] }));
  } else if (action === 'test') {
    const all = samples('test'),
      model = JSON.parse(readFileSync(target));
    console.log(
      JSON.stringify(
        [all, ...[1, 2].map((i) => all.filter((r) => r.camera === i))].map((q) => report(q, model)),
      ),
    );
  } else throw Error('Chọn fit hoặc test');
}
