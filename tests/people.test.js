import test from 'node:test';
import assert from 'node:assert/strict';
import { searchPerson, distinctPerson } from '../src/core/people-search.js';
import { sparse } from '../scripts/people-samples.js';

function pose(x, y, up = 1, length = 0.14) {
  const dx = (Math.sqrt(1 - up * up) * length) / 2;
  return {
    x,
    y,
    length,
    up,
    shoulder: { x: x - dx, y: y - (length * up) / 2 },
    hip: { x: x + dx, y: y + (length * up) / 2 },
    knee: { x, y: y + 0.17 },
    ankle: { x, y: y + 0.3 },
  };
}
const motion = (x, y, share = 0.04) => ({ x, y, top: y - 0.15, share });
test('look for an additional person only at unexplained motion, on either side', () => {
  for (const x of [0.2, 0.8]) {
    const b = pose(x, 0.4),
      m = motion(1 - x, 0.4);
    assert.equal(searchPerson([], m), undefined);
    assert.equal(searchPerson([b], motion(x, 0.5)), undefined);
    assert.equal(searchPerson([b], { ...m, share: 0.001 }), undefined);
    const area = searchPerson([b], m, m);
    assert.ok(distinctPerson(pose(1 - x, 0.4), area, [b], 1));
    assert.equal(distinctPerson(b, area, [b], 1), false);
    assert.equal(distinctPerson(pose(1 - x, 0.01), { ...area, y: 0.01 }, [b], 1), false);
    assert.equal(distinctPerson(null, area, [b], 1), false);
  }
});
test('sparse extraction reuses unique poses, never invents unselected candidates', () => {
  const row = { motion: null, body: pose(0.3, 0.5), candidates: 1, crop: false };
  assert.equal(sparse(row), undefined);
  for (const patch of [{ body: null }, { crop: true }, { candidates: 2 }])
    assert.equal(sparse({ ...row, ...patch }).redo, true);
  assert.equal(sparse({ ...row, motion: motion(0.8, 0.4) }).redo, false);
});

import { PeopleMonitor, PeopleTracker } from '../src/core/people.js';
const pair = (x, y) => [pose(x, 0.35), pose(y, 0.35)];

test('simultaneous trajectories survive reordering and crossings, never duplicating a pose', () => {
  const tracker = new PeopleTracker();
  for (const [i, x] of [0.15, 0.29, 0.44, 0.59, 0.73].entries()) {
    const bodies = pair(x, 1 - x);
    const { visible } = tracker.step(i / 5, { bodies: i % 2 ? bodies.reverse() : bodies });
    assert.equal(visible.length, 2);
    assert.equal(visible[0].id, 1);
    assert.equal(visible[0].body.x, x);
    assert.notEqual(visible[0].index, visible[1].index);
  }
  assert.equal(
    tracker.step(1, { bodies: [pose(0.74, 0.35), pose(0.745, 0.35)] }).visible.length,
    1,
  );
});
test('a tie breaks evidence instead of giving one observation to both people', () => {
  const tracker = new PeopleTracker();
  tracker.step(0, { bodies: pair(0.35, 0.65) });
  const result = tracker.step(0.2, { bodies: [pose(0.5, 0.35)] });
  assert.equal(result.ambiguous, true);
  assert.deepEqual(result.visible, []);
  assert.ok(tracker.tracks.every((p) => p.history.every((r) => !r.body)));
});
test('missed observations are never displayed as estimated joints, short gaps retain the ID', () => {
  const tracker = new PeopleTracker();
  tracker.step(0, { bodies: pair(0.2, 0.8) });
  const next = tracker.step(0.2, { bodies: [pose(0.8, 0.35)] });
  assert.deepEqual(
    next.visible.map((p) => p.id),
    [2],
  );
  assert.deepEqual(
    tracker.step(0.4, { bodies: pair(0.8, 0.2) }).visible.map((p) => p.id),
    [1, 2],
  );
  for (let i = 3; i <= 8; i++) tracker.step(i / 5, { bodies: [pose(0.8, 0.35)] });
  assert.deepEqual(
    tracker.step(1.8, { bodies: pair(0.8, 0.2) }).visible.map((p) => p.id),
    [2, 3],
  );
  for (const t of [3, 2, 2])
    assert.ok(tracker.step(t, { bodies: pair(0.8, 0.2) }).visible[0].id > 3);
  assert.throws(() => tracker.step(NaN, { bodies: [] }));
});
test('two independent falls can both be confirmed at the same instant', () => {
  const monitor = new PeopleMonitor();
  const falls = [];
  for (let i = 0; i < 9; i++) {
    const bodies = [0.2, 0.8].map((x) => (i < 2 ? pose(x, 0.35) : pose(x, 0.55, 0.12)));
    const { events } = monitor.step(i / 5, { bodies, events: [] }, i === 8);
    falls.push(...events);
  }
  assert.deepEqual(
    falls.map((e) => e.person),
    [1, 2],
  );
  assert.equal(falls[0].at, falls[1].at);
});
test('repeated images and an unrelated handoff cannot combine into a fall', () => {
  const tracker = new PeopleTracker();
  for (let i = 0; i < 12; i++) {
    const bodies = i < 4 ? [pose(0.15, 0.34)] : [pose(0.8, 0.67, 0.1)];
    const res = tracker.step(i / 5, { bodies, motion: motion(0.8, 0.67) }, i === 11);
    assert.equal(res.events.length, 0);
    if (i === 4) assert.equal(res.visible[0].id, 2);
  }
});
test('only one track owns local motion and a third person cannot overwrite the first two', () => {
  const tracker = new PeopleTracker();
  tracker.step(0, { bodies: pair(0.2, 0.8) });
  tracker.step(0.2, { bodies: [...pair(0.2, 0.8), pose(0.55, 0.3)], motion: motion(0.22, 0.4) });
  assert.equal(tracker.tracks.length, 2);
  assert.equal(tracker.tracks.filter((p) => p.history.at(-1).motion).length, 1);
  assert.equal(new PeopleTracker(1).step(0, { bodies: pair(0.2, 0.8) }).visible.length, 1);
  assert.throws(() => new PeopleTracker(3));
});
test('scene events survive, duplicate alarms are scoped to each person', () => {
  const m = new PeopleMonitor(),
    bodies = pair(0.2, 0.8);
  const zone = { kind: 'zone' },
    move = { kind: 'move' },
    review = { kind: 'review' };
  const fall = { kind: 'fall', at: 0 };
  assert.deepEqual(
    m.step(0, { bodies, events: [fall, move, zone, review], selected: bodies[0] }).events,
    [fall, move, zone, review],
  );
  m.tracker.step = () => ({
    events: [1, 2].map((person) => ({ kind: 'fall', person, at: 0.2 })),
    visible: [],
  });
  assert.deepEqual(m.step(0.2, { bodies, events: [move] }).events, [
    { kind: 'fall', person: 2, at: 0.2 },
    move,
  ]);
});

import { extend, evaluateClip } from '../scripts/report-people.js';
test('replay requires the full candidate set including recovered observations', () => {
  const b = pose(0.2, 0.4),
    q = { body: b, candidates: 2, crop: false };
  assert.throws(() => extend(q, null));
  assert.throws(() => extend(q, { bodies: [b], searched: false }));
  assert.throws(() => extend({ ...q, candidates: 1 }, { bodies: [b], searched: false }));
  assert.throws(() => evaluateClip({ id: 'x', rows: [] }, { id: 'y' }));
});
test('two isolated glimpses of a bystander are insufficient for a multi-person event', () => {
  const tracker = new PeopleTracker();
  const alerts = [];
  for (let i = 0; i <= 5; i++) {
    const bodies = [i < 2 ? pose(0.25, 0.35) : pose(0.25, 0.55, 0.12)];
    if ([0, 5].includes(i)) bodies.push(pose(0.8, 0.35));
    alerts.push(...tracker.step(i / 5, { bodies }).events);
  }
  assert.deepEqual(alerts, []);
});

import { studyJobs, directClip } from '../scripts/people-study.js';
import { readTrial } from '../scripts/prepare-upfall.js';
import { validateMetadata, pairInputs } from '../scripts/paired-upfall.js';
test('the second take is never substituted for the first and contains the two daily controls', () => {
  assert.equal(studyJobs(1).length, 24);
  const pairs = studyJobs(2);
  assert.equal(pairs.length, 36);
  for (const activity of [5, 8, 9])
    assert.equal(
      new Set(pairs.filter((p) => p.activity === activity).map((p) => p.subject)).size,
      12,
    );
  assert.deepEqual(studyJobs(3), pairs);
  assert.throws(() => studyJobs(4));
  assert.throws(() => pairInputs(2, 5, 0));
  const csv = ['time', 'units', '2018-07-04T12:04:00,4,5,2,5', '2018-07-04T12:04:10,4,5,2,5'].join(
    '\n',
  );
  assert.throws(() => readTrial(csv, 4, 5));
  assert.deepEqual(readTrial(csv, 4, 5, 2).interval, { start: 0, end: 10 });
  const meta = 'header\n4,5,action,fall,2,1,2\n4,5,action,fall,2,2,2';
  validateMetadata(meta, 4, 5, 2, 2);
  assert.throws(() => readTrial(csv, 4, 5, 3));
  assert.deepEqual(readTrial(csv.replaceAll(',5,2,5', ',5,3,5'), 4, 5, 3).interval, {
    start: 0,
    end: 10,
  });
  assert.throws(() => validateMetadata(meta, 4, 5, 2, 3));
  validateMetadata(meta.replaceAll('fall,2,', 'fall,3,'), 4, 5, 2, 3);
  assert.throws(() => validateMetadata(meta, 4, 5, 2));
});
test('a browser replay must agree with live event time, mode and trajectory', () => {
  const label = { id: 'test' };
  const data = {
    id: 'test',
    rows: Array.from({ length: 50 }, () => ({ bodies: [], events: [] })),
    live: [],
  };
  data.rows[8].events.push({ kind: 'fall', at: 1.6, mode: 'tilt' });
  assert.throws(() => directClip(label, data));
  data.live = [[1.6, 'tilt', null]];
  assert.deepEqual(directClip(label, data).current.alerts, [1.6]);
  data.rows.pop();
  assert.throws(() => directClip(label, data));
});

import { locate, referenceIndices } from '../scripts/audit-people.js';
test('location audit separates absence, other and unknown, preferring any visible actor', () => {
  const ref = { actor: [40, 80, 72, 120], other: [150, 60, 202, 120] };
  const a = pose(0.25, 0.4),
    b = pose(0.8, 0.4);
  assert.equal(locate([b], ref), 'other');
  assert.equal(locate([b, a], ref), 'actor');
  assert.equal(locate([], ref), 'missing');
  assert.equal(locate([undefined], ref), 'missing');
  assert.equal(locate([pose(0.5, 0.5)], ref), 'unknown');
  assert.throws(() => locate([a], { ...ref, actor: [20, 10, 19, 18] }));
});
test('manual audit uses all in-label frames on trial 1 and fixed quantiles on trial 2', () => {
  assert.deepEqual(referenceIndices({ start: 0.61, end: 1.4 }, 1), [4, 5, 6, 7]);
  assert.deepEqual(referenceIndices({ start: 1, end: 3 }, 2), [7, 10, 13]);
});
