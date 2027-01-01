// Export only research labels and alert times. Never copy traces, coordinates,
// filenames from cameras, pixels or the contents of the local monitor journal.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { archive, fresh, replay, metrics } from './rc2-study.js';
import { descentThreshold } from '../src/core/watch.js';
const file = 'reports/RC2-UP-Fall.csv';
const header = 'set,clip,camera,fall,start_s,end_s,RC1_alerts_s,RC2_alerts_s';
const numeric = (field) => (field ? field.split(' ').map(Number) : []);
function parse(line) {
  const [set, id, cam, fall, start, end, base, final] = line.split(',');
  const match = /^up-s(\d+)-a(\d+)-c([12])(?:-t[23])?$/.exec(id);
  assert.ok(match && Number(match[3]) === Number(cam));
  assert.equal(Number(fall), Number(Number(match[2]) <= 5));
  const interval = +fall ? { start: +start, end: +end } : null;
  if (interval)
    assert.ok(
      start && end && interval.start >= 0 && interval.end >= interval.start && interval.end <= 10,
    );
  const rc1 = numeric(base),
    rc2 = numeric(final);
  assert.ok([...rc1, ...rc2].every((t) => t >= 0 && t < 10 && Number.isInteger(t * 5)));
  return { set, id, camera: Number(cam), fall: !!+fall, interval, rc1, rc2 };
}
function write(dir) {
  const lines = [header];
  function add(set, clips) {
    for (const c of clips)
      lines.push(
        [
          set,
          c.id,
          c.camera,
          Number(!!c.fall),
          c.interval?.start,
          c.interval?.end,
          c.rc1.join(' '),
          c.rc2.join(' '),
        ].join(','),
      );
  }
  for (const set of ['train', 'dev', 'test']) add(set, replay(archive(set), descentThreshold));
  for (const set of ['pixels', 'fresh']) {
    const rows = [1, 2, 3, 4].flatMap((k) =>
      readFileSync(join(dir, set + k + '.ndjson'), 'utf8')
        .split('\n')
        .filter((l) => l.startsWith('{'))
        .map((s) => JSON.parse(s)),
    );
    const expected = set === 'pixels' ? archive('test') : fresh();
    assert.equal(rows.length, expected.length);
    add(
      set,
      expected.map((c) => {
        const row = rows.find((r) => r.id === c.id);
        assert.ok(row && row.fall === c.fall && row.camera === c.camera);
        return { ...c, rc1: row.rc1, rc2: row.rc2 };
      }),
    );
  }
  lines.slice(1).forEach(parse);
  writeFileSync(file, lines.join('\n') + '\n');
}
if (process.argv[2] === 'export') write(process.argv[3]);
const [title, ...records] = readFileSync(file, 'utf8').trim().split(/\r?\n/);
assert.equal(title, header);
const rows = records.map(parse);
const sets = ['train', 'dev', 'test', 'pixels', 'fresh'];
assert.ok(rows.every((r) => sets.includes(r.set)));
assert.equal(
  new Set(rows.filter((c) => c.set !== 'pixels').map((c) => c.id)).size,
  rows.filter((c) => c.set !== 'pixels').length,
);
const summary = [];
for (const [i, set] of sets.entries()) {
  const all = rows.filter((c) => c.set === set);
  assert.equal(all.length, [302, 182, 124, 124, 58][i]);
  assert.equal(new Set(all.map((c) => c.id)).size, all.length);
  for (const r of all) {
    const other = all.find((c) => c.id === r.id.replace('-c' + r.camera, '-c' + (3 - r.camera)));
    assert.deepEqual(other?.interval, r.interval);
    if (set === 'pixels')
      assert.deepEqual(rows.find((c) => c.set === 'test' && c.id === r.id)?.interval, r.interval);
  }
  for (const camera of [0, 1, 2]) {
    const clips = all.filter((r) => !camera || r.camera === camera);
    summary.push({ set, camera, rc1: metrics(clips, 'rc1'), rc2: metrics(clips, 'rc2') });
  }
}
if (process.argv[2] === 'check') {
  const expected = JSON.parse(readFileSync('reports/RC2-Ket-qua.json', 'utf8'));
  assert.deepEqual(summary, expected);
  console.log('Recomputed 15 comparisons from ' + rows.length + ' UP-Fall rows.');
} else console.log(JSON.stringify(summary, null, 2));
