import test from 'node:test';
import assert from 'node:assert/strict';
import { seatJobs, seatRates } from '../scripts/seat-samples.js';

test('0.11 uses five new participants, each with eleven actions, and separate exercise videos', () => {
  const pairs = seatJobs('unseen');
  assert.equal(pairs.length, 55);
  for (let subject = 13; subject <= 17; subject++)
    assert.deepEqual(
      pairs.filter((p) => p.subject === subject).map((p) => p.activity),
      Array.from({ length: 11 }, (_, i) => i + 1),
    );
  assert.deepEqual(seatRates('cadence'), [3, 5, 8]);
  assert.deepEqual(seatRates('double'), [5]);
  assert.equal(seatJobs('fitness').length, 5);
  assert.ok(seatJobs('fitness').every((x) => !x.fall && x.id.startsWith('squat-fit')));
  assert.throws(() => seatJobs('development'));
});

import { SeatRule } from '../src/core/seat.js';
import { shortFall, replaySeat } from '../scripts/report-seat.js';

const pose = (x, y, up = 1, k = 0.72) => ({
  x,
  y,
  up,
  length: 0.2,
  shoulder: { x, y: y - up * 0.1 },
  hip: { x, y: y + up * 0.1 },
  knee: { x, y: k },
  ankle: null,
});
const mov = (x, y, share = 0.06) => ({ x, y, top: y - 0.15, share });
const row = (body, motion = null) => ({ body, motion, events: [] });
const stand = row(pose(0.4, 0.36));
const rapid = [
  stand,
  stand,
  row(pose(0.46, 0.42), mov(0.44, 0.49)),
  row(pose(0.56, 0.65), mov(0.56, 0.69)),
];
const seat = row(pose(0.5, 0.38, 1, 0.5));
const side = [
  seat,
  seat,
  row(pose(0.6, 0.48, 0.76), mov(0.6, 0.5)),
  row(pose(0.74, 0.64, 0.24), mov(0.72, 0.65)),
];
function play(rows, options, rate = 5) {
  const rule = new SeatRule(options);
  return rows.flatMap((r, i) => rule.step(i / rate, r));
}
test('rapid descent can be confirmed at the landing sample with no future frames', () => {
  for (const rate of [3, 5, 8]) {
    const result = play(rapid, {}, rate);
    assert.equal(result.length, 1);
    assert.equal(result[0].mode, 'rapid');
    assert.equal(result[0].at, 3 / rate);
  }
  assert.deepEqual(play(rapid, { rapid: false }), []);
  assert.deepEqual(play(rapid.slice(0, -1)), []);
});
test('a seated fall needs both moving shoulders and a descending hip', () => {
  assert.equal(play(side)[0].mode, 'seated');
  assert.deepEqual(play(side, { seat: false }), []);
  assert.deepEqual(play([...side.slice(0, -1), row(pose(0.7, 0.48, 0.2), mov(0.72, 0.54))]), []);
  assert.deepEqual(play([...side.slice(0, -1), row(pose(0.74, 0.64, 0.24))]), []);
});
test('ignore missing joints, planted feet, nearby motion alone, and switched identities', () => {
  for (const patch of [
    { reset: true },
    { motion: null },
    { body: null },
    { motion: mov(1.4, 0.7) },
    { pending: true },
    { cleared: true },
    { body: { ...rapid[3].body, ankle: { x: 0.54, y: 0.92 } } },
  ]) {
    assert.deepEqual(play([...rapid.slice(0, -1), { ...rapid[3], ...patch }]), []);
  }
  const rule = new SeatRule();
  rapid.slice(0, 3).forEach((r, i) => rule.step(i / 5, r));
  assert.deepEqual(rule.step(1, rapid[3]), []);
  assert.deepEqual(
    play([stand, { ...stand, body: { ...stand.body, knee: null } }, ...rapid.slice(2)]),
    [],
  );
});
test('inverted posture requires two moving frames and leg support for the orientation', () => {
  const inverted = row(pose(0.52, 0.72, -1, 0.5), mov(0.52, 0.68));
  const invalid = row(pose(0.52, 0.72, -1, 0.8), mov(0.52, 0.68));
  assert.equal(play([inverted, inverted])[0].mode, 'backward');
  assert.deepEqual(play([invalid, invalid]), []);
  assert.deepEqual(play([inverted, { ...inverted, motion: null }]), []);
  assert.deepEqual(play([inverted, { ...inverted, reset: true }]), []);
});
test('the foreground expansion requires a linked body and real consecutive motion', () => {
  const sweep = (y, length, share, cy, body = null) => ({
    ...row(body, mov(0.5, cy)),
    shape: { x: 0.5, y, angle: 5, elongation: 3, length, share },
  });
  const rows = [
    sweep(0.33, 0.3, 0.02, 0.35, pose(0.5, 0.33)),
    sweep(0.4, 0.47, 0.035, 0.47),
    sweep(0.52, 0.65, 0.06, 0.72),
  ];
  assert.equal(play(rows)[0].mode, 'expansion');
  for (const patch of [{ motion: null }, { reset: true }, { shape: null }]) {
    assert.deepEqual(play([rows[0], { ...rows[1], ...patch }, rows[2]]), []);
  }
  assert.deepEqual(play([{ ...rows[0], body: null }, ...rows.slice(1)]), []);
});
test('suppress a duplicate following the new event, preserve object events and new targets', () => {
  const alert = { kind: 'fall', at: 0.8 },
    other = { kind: 'move', at: 0.8 };
  const incoming = { ...stand, events: [other, alert] };
  assert.deepEqual(
    play([...rapid, incoming]).map((e) => e.kind),
    ['fall', 'move'],
  );
  assert.deepEqual(
    play([...rapid, { ...incoming, reset: true }]).map((e) => e.kind),
    ['fall', 'move', 'fall'],
  );
  assert.deepEqual(play([incoming]), [other, alert]);
});
test('score the signed interval and on-grid decision, including the inclusive one-second limit', () => {
  const clip = {
    fall: true,
    interval: { start: 0.4, end: 1.4 },
    rows: rapid,
    rate: 5,
    duration: 0.8,
  };
  assert.ok(shortFall(clip));
  assert.ok(!shortFall({ ...clip, interval: null }));
  assert.ok(!shortFall({ ...clip, interval: { start: 0.4, end: 1.401 } }));
  assert.deepEqual(replaySeat(clip, {}).alerts, [0.6]);
  assert.deepEqual(replaySeat(clip, null).alerts, []);
  assert.throws(() => replaySeat({ ...clip, duration: 1 }, {}));
});

import { seatCounts } from '../scripts/render-seat.js';
test('seat dashboard checks denominators, separates participants and omits private observations', () => {
  const read = (set) => {
    const [n, positive, negative] = { prior: [2, 19, 24], new: [6, 17, 19], unseen: [13, 25, 30] }[
      set
    ] ?? [0, 4, 4];
    const x = {
      tp: positive,
      fn: 0,
      tn: negative,
      fp: 0,
      timed: positive,
      strict: positive,
      miss: 0,
      rows: 'private',
    };
    const bucket = {
      groups: { '5-squat': { fp: 0, tn: { exercise: 4, fitness: 5, squat: 10 }[set] } },
      joint: { '5-fall': [0, 0, 0, positive] },
      short: {},
      activities: {},
      subjects: {},
    };
    for (let c of ['5-c1', '5-c2']) {
      bucket.groups[c] = x;
      bucket.short[c] = x;
      for (let i = 0; i < 5; i++) bucket.subjects[c + '-s' + (i + n)] = x;
      for (let i = 1; i <= 11; i++) bucket.activities[c + '-a' + i] = x;
    }
    return { set, current: bucket, baseline: bucket };
  };
  const data = seatCounts(read);
  assert.deepEqual(
    data.groups.map((g) => g.people.length),
    [4, 4, 5],
  );
  assert.ok(!JSON.stringify(data).includes('private'));
  assert.throws(() => seatCounts((set) => read(set === 'unseen' ? 'new' : set)));
  assert.throws(() =>
    seatCounts((set) => {
      const r = read(set);
      if (set === 'fitness') r.current.groups['5-squat'].tn = 4;
      return r;
    }),
  );
});

import { maskJobs } from '../scripts/audit-seat-mask.js';

test('edge controls pair each chair fall with normal sitting by the same subject', () => {
  const jobs = maskJobs();
  const subjects = [2, 3, 4, 5, 6, 8, 9, 13, 14, 15, 16, 17];
  assert.equal(jobs.length, 24);
  for (const subject of subjects) {
    assert.deepEqual(
      jobs.filter((j) => j.subject === subject).map((j) => j.activity),
      [5, 8],
    );
  }
});
