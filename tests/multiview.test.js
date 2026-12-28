import test from 'node:test';
import assert from 'node:assert/strict';
import { MultiViewFallDetector } from '../src/core/multiview.js';
import { DistantFallDetector } from '../src/core/distant.js';

const up = { x: 0.5, y: 0.35, up: 0.98, length: 0.12 };
const side = { ...up, x: 0.61, y: 0.58, up: 0.18 };
const outline = { x: 0.61, y: 0.58, length: 0.4, angle: 52, elongation: 1.8, share: 0.03 };
const burst = { x: 0.58, y: 0.52, top: 0.32, share: 0.05 };
const start = [[], [up], [up]];
const landed = [
  [side, outline, burst],
  [null, outline],
  [null, outline, null, side],
];
function run(rows, rate = 5, detector = new MultiViewFallDetector()) {
  return rows
    .map(([body, shape, motion, recovered], i) =>
      detector.push(i / rate, body, motion, recovered, shape),
    )
    .filter(Boolean);
}

test('a diagonal fall with a missing pose uses seconds, includes a crop and works in a mirror', () => {
  assert.deepEqual(run([...start, ...landed], 5, new DistantFallDetector()), []);
  for (const rate of [3, 5, 8]) {
    const rows = [...start, ...landed, ...Array(12).fill([side, outline])];
    for (const sign of [1, -1]) {
      const mirror = (p) => p && { ...p, x: 0.7 + sign * (p.x - 0.7), angle: p.angle * sign };
      const events = run(
        rows.map((row) => row.map(mirror)),
        rate,
      );
      assert.equal(events.length, 1);
      assert.equal(events[0].mode, 'oblique');
      assert.ok(events[0].at - 3 / rate >= 0.375 - 1e-6);
    }
  }
});

test('slow, remote or missing movement, a single tilt, a return and a cut cannot confirm', () => {
  for (const motion of [null, { ...burst, share: 0.01 }, { ...burst, x: 1.3 }]) {
    assert.deepEqual(run([...start, [side, outline, motion], ...landed.slice(1)]), []);
  }
  for (const end of [
    [null, outline],
    [up, outline],
    [side, null],
    [side, { ...outline, x: 1.1 }],
  ]) {
    assert.deepEqual(run([...start, ...landed.slice(0, 2), end]), []);
  }
  assert.deepEqual(run([...start, ...landed], 2), []);
  assert.deepEqual(run([...start, ...landed.map(([, s, m]) => [null, s, m])]), []);
  assert.deepEqual(run([[{ ...up, length: 0.26 }], ...landed]), []);
  assert.deepEqual(run([[up], [], [], [], ...landed]), []);
});

test('foreshortening toward the camera requires a swing, anchored poses and shortening', () => {
  const orig = { ...outline, x: 0.5, y: 0.45, angle: 0 };
  const end = { ...outline, x: 0.66, y: 0.48, angle: 16 };
  const compact = { ...up, x: end.x, y: 0.44, length: 0.072 };
  function trial(angle, pose) {
    return run([
      [],
      [up, orig],
      [null, { ...end, angle }, burst],
      [null, end],
      [null, end],
      [pose, end],
    ]);
  }
  assert.equal(trial(55, compact)[0].mode, 'foreshortened');
  assert.deepEqual(trial(12, compact), []);
  assert.deepEqual(trial(55, { ...compact, length: 0.12 }), []);
  assert.deepEqual(trial(55, { ...compact, x: 1.3 }), []);
});

test('an upright-looking landing requires a long horizontal axis and a person nearby', () => {
  const across = { ...outline, x: 0.81, length: 0.55, angle: 88, elongation: 3 };
  const pose = { ...up, x: across.x, y: across.y };
  const trial = (s, p) => run([...start, [p, s, burst], [null, { ...s, angle: -89 }], [null, s]]);
  assert.equal(trial(across, pose)[0].mode, 'projected');
  assert.deepEqual(trial(across, null), []);
  assert.deepEqual(trial({ ...across, length: 0.36 }, pose), []);
  assert.deepEqual(trial({ ...across, elongation: 1.5 }, pose), []);
});

test('a moving outline cannot borrow a distant person after landing', () => {
  const before = { ...outline, x: 0.5, y: 0.38, angle: 0 };
  const after = { ...before, x: 0.78, angle: 70 };
  const other = { ...up, x: 1.35 };
  const rows = [
    [],
    [up, before],
    [up, before],
    [{ ...up, x: 0.78 }, after],
    [other, after],
    [other, after],
  ];
  assert.equal(run(rows, 5, new DistantFallDetector())[0].mode, 'lateral');
  assert.deepEqual(run(rows), []);
  assert.equal(run([...rows.slice(0, 4), [null, after], [null, after]])[0].mode, 'lateral');
});

test('shrinking foreground must not turn weak movement into a burst after the fact', () => {
  const narrow = { ...outline, share: 0.015 };
  assert.deepEqual(
    run([...start, [side, outline, { ...burst, share: 0.02 }], [side, narrow], [side, narrow]]),
    [],
  );
});

test('a quick return upright with strong motion cancels a drop, stillness preserves it', () => {
  const lower = { ...up, y: 0.75 };
  const below = { ...outline, x: 0.5, y: 0.78 };
  const rises = { ...below, angle: 0, y: 0.68 };
  const seq = [[], [up], [up], ...Array(3).fill([lower, below])];
  const end = [lower, rises, burst];
  assert.equal(run([...seq, end], 5, new DistantFallDetector())[0].mode, 'drop');
  assert.deepEqual(run([...seq, end]), []);
  assert.equal(run([...seq, [lower, rises]])[0].mode, 'drop');
});

test('a stationary unrelated foreground must not confirm a remote recovered pose', () => {
  const far = { ...outline, x: 1.26 };
  const seq = [[null, null, null, up], [null, null, null, up], ...Array(4).fill([side, far])];
  assert.equal(run(seq, 5, new DistantFallDetector())[0].mode, 'recovered');
  assert.deepEqual(run(seq), []);
  assert.equal(run([...seq.slice(0, -1), [side, far, burst]])[0].mode, 'recovered');
});
