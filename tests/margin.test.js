import test from 'node:test';
import assert from 'node:assert/strict';
import { WalkRule } from '../src/core/walk.js';
const pose = (x, up = 1, length = 0.24, y = 0.61) => ({
  x,
  y,
  up,
  length,
  hip: { x, y: y + (up * length) / 2 },
  shoulder: { x, y: y - (up * length) / 2 },
  knee: { x, y: y + up * length },
  ankle: null,
});
const tilt = { kind: 'fall', person: 1, mode: 'tilt', at: 1, start: 0.4, detail: 'Nghi ngã.' };
const row = (body, events = [], id = 1) => ({ visible: body ? [{ id, body }] : [], events });
function start(width = 1, side = 1) {
  const rule = new WalkRule(width),
    x = (n) => (side === 1 ? n : width - n);
  rule.step(0.8, row(pose(x(0.07), -1, 0.09)));
  const zone = { kind: 'zone' };
  const first = rule.step(1, row(pose(x(0.04)), [zone, tilt]));
  assert.deepEqual(first.events, [zone]);
  assert.equal(first.walkHeld, 1);
  return { rule, x };
}
test('require measured, sustained inward walking on either side at all supported rates', () => {
  for (const rate of [3, 5, 8])
    for (const side of [-1, 1])
      for (const width of [0.75, 1, 16 / 9]) {
        const { rule, x } = start(width, side);
        let result;
        for (let i = 1; i <= Math.ceil(0.75 * rate); i++) {
          result = rule.step(1 + i / rate, row(pose(x(0.04 + (0.22 * i) / rate))));
          assert.equal(result.events.length, 0);
          if (result.walkCleared != null) break;
        }
        assert.equal(result.walkCleared, 1);
        assert.equal(result.walkPending, false);
      }
});
test('return the original alert on uncertainty, including end, interruption and another fall', () => {
  const other = { ...tilt, person: 2, at: 1.2 };
  for (const [t, frame, end] of [
    [1.2, row(null)],
    [1.2, row(pose(0.13), [], 2)],
    [1.2, { ...row(pose(0.14)), ambiguous: true }],
    [1.2, row(pose(0.12, 0))],
    [1.2, row(pose(0.12, 1, 0.24, 0.82))],
    [1.2, row(pose(0.13)), true],
    [1.2, row(pose(0.12), [other])],
    [1.41, row(pose(0.11))],
    [
      1.2,
      {
        events: [],
        visible: [
          { id: 1, body: pose(0.13) },
          { id: 2, body: pose(0.24) },
        ],
      },
    ],
  ]) {
    const { rule } = start();
    const r = rule.step(t, frame, end);
    assert.equal(r.walkPending, false);
    assert.equal(r.events[0].at, t);
    assert.equal(r.events[0].delayedFrom, 1);
    assert.equal(r.events[0].person, 1);
    assert.deepEqual(r.events.slice(1), frame.events);
    assert.deepEqual(rule.step(t + 0.2, row(pose(0.12))).events, []);
  }
  const { rule } = start();
  for (const t of [1.2, 1.4, 1.6]) assert.equal(rule.step(t, row(pose(0.04))).walkPending, true);
  assert.equal(rule.step(1.8, row(pose(0.04))).events[0].at, 1.8);
  assert.equal(tilt.at, 1);
});
test('border, missing joint or scale change alone never hold a fall', () => {
  for (const [b, events, end] of [
    [pose(0.04, 1, 0.15)],
    [pose(0.04, 0.1)],
    [pose(0.3)],
    [{ ...pose(0.04), knee: null }],
    [{ ...pose(0.04), ankle: { y: 0.95 } }],
    [pose(0.04), [{ ...tilt, mode: 'border' }]],
    [pose(0.04), [tilt, { ...tilt, person: 2 }]],
    [pose(0.04), [tilt], true],
    [pose(0.04), [{ ...tilt, person: undefined }]],
    [pose(0.04), [{ ...tilt, delayedFrom: 0.5 }]],
  ]) {
    const rule = new WalkRule(1);
    rule.step(0.8, row(pose(0.04, 1, 0.08)));
    const input = row(b, events ?? [tilt]);
    assert.deepEqual(rule.step(1, input, end).events, input.events);
  }
  assert.throws(() => new WalkRule(0));
  assert.throws(() => new WalkRule(1).step(NaN, row(null)));
  const { rule } = start();
  assert.deepEqual(rule.step(0, row(null)).events, []);
});

test('a nearby raw candidate with no ID prevents clearing a pending alert', () => {
  const { rule } = start();
  const b = pose(0.13);
  const r = rule.step(1.2, row(b), false, [b, pose(0.24)]);
  assert.equal(r.events[0].delayedFrom, 1);
  assert.equal(r.walkPending, false);
});

import { checkSeparation } from '../scripts/check-separation.js';
import { SeparateAlerts } from '../src/core/separate.js';
import { ReviewFlags } from '../src/core/review-flags.js';

test('keep the correct people, modes and timestamps across rates, frame order and reflection', () => {
  assert.deepEqual(checkSeparation(), {
    together: { runs: 12, before: 0, after: 12 },
    staggered: { runs: 24, before: 24, after: 24 },
    single: { runs: 12, before: 12, after: 12 },
  });
});
const inverted = pose(0.45, -1, 0.14);
const sameBody = { id: 1, body: inverted };
const landing = { kind: 'fall', mode: 'landing', person: 1, at: 1 };
const backward = { kind: 'fall', mode: 'backward', at: 1.2, start: 1 };
function observations(changes = {}) {
  return { selected: inverted, bodies: [inverted], events: [], ...changes };
}
function merge(first = {}, second = {}, prior) {
  const review = new ReviewFlags(),
    q = new SeparateAlerts();
  function run(t, frame, visible, events) {
    const tracked = { visible, events };
    return q.step(t, { ...tracked, events: review.step(t, tracked, frame.selected) }, frame).events;
  }
  if (prior) run(0.8, observations(), [prior], []);
  run(1, observations(first), [sameBody], [landing]);
  return run(1.2, observations(second), [sameBody], [backward])[0];
}
test('require the selected body at both samples and reject unassigned or recently hidden competitors', () => {
  assert.equal(merge().repeatPerson, 1);
  assert.equal(merge().repeatOf, 1);
  assert.equal(merge({}, {}, { id: 2, body: pose(0.9) }).repeatOf, 1);
  for (const changes of [
    { selected: null },
    { selected: pose(0.8, -1) },
    { bodies: [inverted, pose(0.55, -1)] },
    { selected: pose(0.45, -1, 0.3) },
  ]) {
    assert.deepEqual(merge(changes), backward);
    assert.deepEqual(merge({}, changes), backward);
  }
  assert.deepEqual(merge({}, {}, { id: 2, body: pose(0.55) }), backward);
});
test('do not restore ambiguous, previously notified or unlocalized scene alerts', () => {
  const second = { id: 2, body: pose(0.9, 0.1, 0.14) };
  const tracked = { visible: [sameBody, second], events: [] };
  const other = { ...tilt, person: 2, at: 1.2 };
  const frame = observations({ bodies: [inverted, second.body] });
  const trial = (patch = {}, extra = {}, first = [], time = 1.2) => {
    const q = new SeparateAlerts();
    q.step(1, { ...tracked, events: first }, frame);
    return q.step(
      time,
      { ...tracked, events: [other], ...patch },
      { ...frame, events: [backward], ...extra },
    ).events;
  };
  const pair = trial();
  assert.deepEqual(
    pair.map((e) => e.person),
    [2, 1],
  );
  for (const patch of [
    { ambiguous: true },
    { waiting: 1 },
    { relinked: 1 },
    { cleared: [0.8] },
    { visible: [sameBody] },
  ])
    assert.deepEqual(trial(patch), [other]);
  for (const extra of [
    { selected: null },
    { selected: second.body },
    { events: [{ ...backward, mode: 'secondary' }] },
    { bodies: [...frame.bodies, pose(0.54)] },
  ])
    assert.deepEqual(trial({}, extra), [other]);
  assert.deepEqual(trial({}, {}, [landing]), [other]);
  assert.deepEqual(trial({}, {}, [], 1.7), [other]);
});

test('a stationary tilted bystander cannot inherit a concurrent scene tilt', () => {
  for (const standing of [false, true]) {
    const q = new SeparateAlerts();
    const one = pose(0.25, 0.1),
      other = pose(0.82, 0.1),
      scene = { ...tilt, person: undefined };
    const run = (t, b, events = [], source = []) =>
      q.step(
        t,
        {
          visible: [
            { id: 1, body: one },
            { id: 2, body: b },
          ],
          events,
        },
        { selected: b, bodies: [one, b], events: source },
      );
    run(0.6, standing ? pose(0.82, 1, 0.24, 0.35) : other);
    run(0.8, other);
    const r = run(1, other, [tilt], [scene]);
    assert.deepEqual(
      r.events.map((e) => e.person),
      standing ? [1, 2] : [1],
    );
  }
});
import { summarize } from '../scripts/report-stability.js';
test('different takes of the same activity retain independent paired labels', () => {
  const clip = (trial, camera) => ({
    rate: 5,
    trial,
    camera,
    subject: 1,
    activity: 6,
    fall: false,
    duration: 10,
    current: { alerts: camera === trial ? [1] : [] },
  });
  const pairs = [1, 2].flatMap((t) => [clip(t, 1), clip(t, 2)]);
  assert.deepEqual(summarize(pairs, 'current').joint['5-adl'], [0, 1, 1, 0]);
  assert.throws(() => summarize([...pairs, clip(1, 1)], 'current'));
  assert.throws(() => summarize([clip(1, 1), clip(2, 2)], 'current'));
});

import { matchSides } from '../scripts/pair-stress.js';
test('two cards in a composite count as two hits only with different IDs, halves and matching times', () => {
  const a = { at: 1.4, id: 1, side: 0 };
  const b = { at: 1.6, id: 2, side: 1 };
  const windows = [
    { start: 1, end: 1.5 },
    { start: 1.3, end: 1.8 },
  ];
  assert.deepEqual(matchSides([a, b], windows), {
    both: true,
    matched: 2,
    unassigned: 0,
    cards: 2,
  });
  for (const change of [{ side: null }, { side: 0 }, { id: 1 }, { id: null }, { at: 1.2 }]) {
    assert.equal(matchSides([a, { ...b, ...change }], windows).matched, 1);
  }
  assert.equal(matchSides([{ ...b, side: null, id: null }], windows).matched, 0);
});
