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
