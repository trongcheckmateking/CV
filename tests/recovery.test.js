import test from 'node:test';
import assert from 'node:assert/strict';
import { ReturnRule } from '../src/core/return.js';
const alarm = (at, person, mode = 'tilt') => ({ kind: 'fall', mode, start: 0, at, person });
function bend(f, x = 0.35) {
  const hip = { x, y: 0.46 + 0.11 * f },
    shoulder = { x: x - 0.07 * f, y: 0.3 + 0.18 * f };
  const length = Math.hypot(hip.y - shoulder.y, hip.x - shoulder.x);
  return {
    x: (hip.x + shoulder.x) / 2,
    y: (hip.y + shoulder.y) / 2,
    hip,
    shoulder,
    length,
    up: (hip.y - shoulder.y) / length,
    ankle: { x, y: 0.71 },
    knee: { x, y: 0.59 + 0.02 * f },
    wrist: { x, y: 0.49 + 0.2 * f },
  };
}
const visible = (body, id = 1) => ({ body, id });
const tracks = (p, events = [], ambiguous = false) => ({ visible: p, events, ambiguous });
function crouch(hz = 5, scene = false, end = false, x = 0.35) {
  const rule = new ReturnRule();
  let last;
  for (let i = 0; i <= 2 * hz; i++) {
    const t = i / hz,
      low = t === 2;
    const body = bend(Math.min(1, Math.max(0, (t - 1) * 1.7)), low ? x : 0.35);
    last = rule.step(
      t,
      tracks([visible(body)], low ? [alarm(t, scene ? undefined : 1)] : []),
      body,
      end && low,
    );
  }
  return { rule, last };
}
test('standing again on the same track clears a supported bend at 3, 5 and 8 Hz', () => {
  for (const hz of [3, 5, 8])
    for (const scene of [true, false]) {
      const { rule, last } = crouch(hz, scene);
      assert.equal(last.waiting, 1);
      const first = rule.step(2 + 1 / hz, tracks([visible(bend(0))]));
      assert.equal(first.waiting, 1);
      const done = rule.step(2 + 2 / hz, tracks([visible(bend(0))]), null, true);
      assert.deepEqual(done.cleared, [2]);
      assert.deepEqual(done.events, []);
      assert.equal(done.waiting, 0);
    }
});
test('no delay on sideward movement or a last-frame alert', () => {
  assert.equal(crouch(5, false, false, 0.6).last.events[0].at, 2);
  assert.equal(crouch(5, false, true).last.events[0].at, 2);
});
test('loss, ambiguity, interruption or a different upright person cannot clear a pending alert', () => {
  for (const [t, r, end] of [
    [2.2, tracks([]), false],
    [2.2, tracks([visible(bend(0), 2)]), false],
    [2.2, tracks([visible(bend(0))], [], true), false],
    [2.6, tracks([visible(bend(0))]), false],
    [2.2, tracks([visible(bend(0))]), true],
  ]) {
    const result = crouch().rule.step(t, r, null, end);
    assert.equal(result.events[0].delayedFrom, 2);
    assert.equal(result.events[0].at, t);
    assert.equal(result.waiting, 0);
  }
});
test('keep independent events while the first person stays down', () => {
  const { rule } = crouch();
  const other = alarm(2.2, 2, 'rapid'),
    move = { kind: 'move', at: 2.2 };
  const v = [visible(bend(1)), visible(bend(0, 0.8), 2)];
  assert.deepEqual(rule.step(2.2, tracks(v, [other, move])).events, [other, move]);
  assert.equal(rule.step(2.4, tracks(v)).events.length, 0);
  const end = rule.step(2.6, tracks(v));
  assert.equal(end.events[0].at, 2.6);
  assert.equal(end.events[0].person, 1);
});
test('a second fall signal on the same person bypasses the wait, clock resets discard old history', () => {
  const { rule } = crouch(),
    e = alarm(2.2, 1);
  assert.deepEqual(rule.step(2.2, tracks([visible(bend(1))], [e])).events, [e]);
  assert.deepEqual(crouch().rule.step(0, tracks([])).events, []);
  assert.throws(() => rule.step(NaN, tracks([])));
});

import { RelinkRule } from '../src/core/relink.js';
function lost(n = 4, obstacle, ambiguous = false) {
  const r = new RelinkRule();
  r.step(0, tracks([visible(bend(0))]));
  for (let i = 1; i <= n; i++)
    r.step(i / 5, tracks(obstacle ? [visible(obstacle, 2)] : [], [], ambiguous));
  return r;
}
test('rejoin uniquely after the raw ID expires and carry aliases into subsequent alerts', () => {
  const r = lost();
  const v = [visible(bend(0), 3)];
  const q = r.step(1, tracks(v));
  assert.equal(q.relinked, 1);
  assert.equal(q.visible[0].id, 1);
  const next = r.step(1.2, { ...tracks(v, [alarm(1.2, 3)]), primary: 3 });
  assert.equal(next.events[0].person, 1);
  assert.equal(next.primary, 1);
  assert.equal(next.relinked, 0);
  assert.equal(lost(5).step(1.2, tracks(v)).relinked, 1);
});
test('reject ambiguous, occupied, too early, distant, stale and discontinuous returns', () => {
  for (const [r, t, b] of [
    [lost(4, bend(0)), 1],
    [lost(4, null, true), 1],
    [lost(3), 0.8],
    [lost(), 1, bend(0, 0.9)],
    [lost(6), 1.4],
    [lost(2), 1],
    [lost(), 0],
  ]) {
    assert.equal(r.step(t, tracks([visible(b ?? bend(0), 3)])).relinked, 0);
  }
  assert.equal(
    lost().step(1, tracks([visible(bend(0, 0.28), 3), visible(bend(0, 0.42), 4)])).relinked,
    0,
  );
});
function drop(motion, other, early = []) {
  const r = new RelinkRule();
  const b = {
    ...bend(0),
    y: 0.71,
    up: -1,
    shoulder: { y: 0.79 },
    hip: { y: 0.63 },
    knee: { y: 0.52 },
    ankle: { y: 0.38 },
  };
  r.step(0, tracks([visible(bend(0))], early));
  for (let i = 1; i < 3; i++) r.step(i / 5, tracks(other ? [visible(other, 2)] : []), motion);
  const result = [];
  for (let i = 3; i <= 5; i++) result.push(r.step(i / 5, tracks([visible(b)])).events);
  return result;
}
test('require motion in the gap and two inverted poses, with no duplicate or borrowed motion', () => {
  const m = { share: 0.04, x: 0.35, y: 0.53 };
  const [a, b, c] = drop(m);
  assert.deepEqual(a, []);
  assert.equal(b[0].mode, 'landing');
  assert.equal(b[0].at, 0.8);
  assert.deepEqual(c, []);
  for (const rows of [
    drop(null),
    drop({ ...m, x: 0.9 }),
    drop(m, { x: 0.35, y: 0.53 }),
    drop(m, null, [alarm(0, 1)]),
  ])
    assert.deepEqual(rows.flat(), []);
});

import { AppearanceHints, palette } from '../src/core/appearance.js';
test('optional shirt colour suggests the old ID only with a unique match, never relabels events', () => {
  const color = (r, g, b) => palette(new Uint8ClampedArray(Array(36).fill([r, g, b, 255]).flat()));
  const red = color(204, 45, 41),
    blue = color(60, 40, 180);
  assert.equal(palette([10, 5, 0, 255]), undefined);
  function trial(after, ambiguous = false) {
    const a = new AppearanceHints();
    const one = tracks([visible(bend(0))]);
    a.step(0, one, () => red);
    for (let i = 1; i <= 4; i++) a.step(i / 5, tracks([], [], ambiguous), () => undefined);
    const next = tracks(
      after.map(([x], i) => visible(bend(0, x), i + 2)),
      [alarm(1, 2)],
    );
    const copy = structuredClone(next);
    const hints = a.step(1, next, (b) => after.find(([x]) => Math.abs(x - b.x) < 1e-5)[1]);
    assert.deepEqual(next, copy);
    return hints;
  }
  assert.equal(
    trial([
      [0.35, red],
      [0.86, blue],
    ]).get(2),
    1,
  );
  for (const rows of [
    [[0.35, blue]],
    [
      [0.35, red],
      [0.85, red],
    ],
    [
      [0.35, red],
      [0.36, red],
    ],
    [[0.91, red]],
    [[0.35, undefined]],
  ])
    assert.equal(trial(rows).size, 0);
  assert.equal(trial([[0.35, red]], true).size, 0);
});
