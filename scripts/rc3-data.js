// Recompute every comparison from the public, anonymised event table.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { hit, metrics } from './rc2-study.js';
const groups = {
  fresh: [58, 34],
  'fresh-gap': [58, 34],
  pixels: [124, 54],
  'pixels-gap': [124, 54],
  dev: [182, 80],
  test: [124, 54],
  home: [8, 8],
  coffee: [20, 20],
  dark: [58, 34],
  boost: [58, 34],
};
const file = 'reports/RC3-Su-kien.csv';
const [header, ...lines] = readFileSync(file, 'utf8').trim().split(/\r?\n/);
assert.equal(header, 'set,clip,camera,fall,start_s,end_s,RC2_alerts_s,RC3_alerts_s');
const keys = new Set(),
  ref = new Map();
for (const line of readFileSync('reports/RC2-UP-Fall.csv', 'utf8').trim().split(/\r?\n/).slice(1)) {
  const [set, id, cam, label, start, end, , base] = line.split(',');
  ref.set(set + '/' + id, [cam, label, start, end, base]);
}
const samples = lines.map((line) => {
  const [set, id, camera, label, start, end, base, current, ...extra] = line.split(',');
  assert.ok(
    Object.hasOwn(groups, set) &&
      /^(up-s\d+-a\d+-c[12](-t[23])?|(home|coffee)-\d+)$/.test(id) &&
      !extra.length,
  );
  assert.ok(!keys.has(set + '/' + id));
  keys.add(set + '/' + id);
  assert.ok(['0', '1'].includes(label));
  const fall = label === '1',
    interval = { start: +start, end: +end };
  if (fall) assert.ok(end && start && +start >= 0 && +end > +start);
  else assert.ok(!start && !end);
  if (set === 'home' || set === 'coffee') {
    assert.ok(
      id.startsWith(set + '-') && +id.split('-')[1] <= groups[set][0] && +id.split('-')[1] >= 1,
    );
  } else {
    const source = ['boost', 'dark'].includes(set) ? 'fresh' : set.split('-')[0];
    const [cam, truth, s, e, baseline] = ref.get(source + '/' + id);
    assert.deepEqual([camera, label, start, end], [cam, truth, s, e]);
    if (set === source) assert.equal(base, baseline);
  }
  function times(s) {
    const arr = s ? s.split(' ').map(Number) : [];
    assert.ok(
      arr.every(
        (t, i) =>
          Number.isInteger(t * 5) && t >= 0 && (!camera || t < 10) && (!i || t >= arr[i - 1]),
      ),
    );
    return arr;
  }
  return { set, id, camera: +camera, fall, interval, rc2: times(base), rc3: times(current) };
});
function describe(rows) {
  const result = {};
  for (const key of ['rc2', 'rc3']) {
    const m = metrics(rows, key);
    result[key] = { ...m, anyFallClip: rows.filter((r) => r.fall && r[key].length).length };
  }
  const correct = (r, k) => r[k].some((t) => hit(r, t));
  result.gained = rows.filter((r) => correct(r, 'rc3') && !correct(r, 'rc2')).length;
  result.lost = rows.filter((r) => correct(r, 'rc2') && !correct(r, 'rc3')).length;
  return result;
}
const summary = {};
for (const [group, total] of Object.entries(groups)) {
  const rows = samples.filter((r) => r.set === group);
  assert.deepEqual([rows.length, rows.filter((r) => r.fall).length], total);
  summary[group] = describe(rows);
  if (['fresh', 'pixels'].includes(group)) {
    for (const c of [1, 2])
      summary[group + '-c' + c] = describe(rows.filter((r) => r.camera === c));
    if (group === 'pixels')
      summary[group + '-chair'] = describe(rows.filter((r) => r.id.includes('-a5-')));
  }
}
summary['home-unique'] = describe(samples.filter((r) => r.set === 'home' && r.id !== 'home-3'));
const stable = JSON.parse(
  JSON.stringify(summary, (_, v) => (typeof v === 'number' ? +v.toFixed(6) : v)),
);
const output = 'reports/RC3-Ket-qua.json';
if (process.argv[2] === 'write') writeFileSync(output, JSON.stringify(stable, null, 2) + '\n');
else assert.deepEqual(stable, JSON.parse(readFileSync(output)));
console.log('RC3', keys.size, 'rows verified');
