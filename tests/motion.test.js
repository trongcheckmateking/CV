import { FallDetector } from '../src/core/fall-detector.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motionRegion, motionWidth, motionHeight } from '../src/core/motion.js';

const tile = () => new Uint8ClampedArray(motionWidth * motionHeight * 4);
function paint(image, x, y, w, h, v = 255) {
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++) {
      const k = 4 * (j * motionWidth + i);
      image.fill(v, k, k + 3);
    }
  return image;
}
test('motion uses normalized height units and the top decile of changed pixels', () => {
  const original = tile(),
    changed = paint(tile(), 36, 42, 24, 12);
  const summary = motionRegion(original, changed, 16 / 9);
  assert.equal(summary.x, 8 / 9);
  assert.equal(summary.y, 48 / 72);
  assert.equal(summary.top, 43.5 / 72);
  assert.equal(summary.share, 288 / (96 * 72));
  assert.deepEqual(motionRegion(changed, original, 16 / 9), summary);
  assert.equal(motionRegion(original, original, 16 / 9), null);
});
test('motion rejects noise, lighting changes, widely separated activity and invalid tile dimensions', () => {
  const original = tile();
  for (const next of [
    paint(tile(), 0, 0, 6, 5),
    paint(tile(), 0, 0, 96, 72, 10),
    paint(tile(), 0, 0, 96, 72),
    paint(paint(tile(), 1, 30, 12, 8), 82, 23, 12, 8),
  ])
    assert.equal(motionRegion(original, next, 4 / 3), null);
  assert.throws(() => motionRegion(original, original.subarray(4), 1), RangeError);
});

const standing = { x: 0.5, y: 0.4, up: 1, length: 0.18 };
const low = { ...standing, y: 0.59, up: 0.15 };
const moving = (y, x = 0.5) => ({ x, y, top: y - 0.1, share: 0.05 });
const tilted = [
  [standing],
  [standing, moving(0.4)],
  [{ ...standing, y: 0.45, up: 0.65 }, moving(0.49)],
  [low, moving(0.62)],
];
const lost = [
  [standing],
  [standing, moving(0.4)],
  [{ ...standing, y: 0.48 }, moving(0.51)],
  [null, moving(0.63)],
  [null, moving(0.77)],
];
const run = (measurements, fps = 5) => {
  const detector = new FallDetector();
  const output = measurements
    .map(([body, region], i) => detector.push(i / fps, body, region))
    .filter(Boolean);
  const tail = detector.finish(measurements.length / fps);
  return [...output, ...(tail ? [tail] : [])];
};
test('motion and a tilted torso can corroborate a rapid fall before the hold timer', () => {
  const events = run(tilted);
  assert.deepEqual(
    events.map(({ mode, start, at }) => [mode, start, at]),
    [['descent', 0.2, 0.6]],
  );
  assert.deepEqual(
    run(tilted.map(([b]) => [b])).map((e) => e.kind),
    ['review'],
  );
});
test('recovery via moving pixels needs descent before loss and a continuous downward path', () => {
  assert.deepEqual(
    run(lost).map((e) => e.mode),
    ['occluded'],
  );
  for (const input of [
    lost.map(([, region]) => [null, region]),
    lost.map(([b, region]) => [b ? standing : null, region]),
    lost.map(([b]) => [b]),
    lost.map(([b, region]) => [b, region && moving(region.y, 1.1)]),
    lost.map(([b], i) => [b, moving(0.8 - 0.1 * i)]),
    lost.map(([b], i) => [b, moving(0.4 + 0.1 * i, i % 2 ? 0.3 : 0.7)]),
    lost.map(([b, region], i) => [b, i === 3 ? null : region]),
    [...lost.slice(0, -1), [standing, moving(0.77)]],
    ...[3, 5, 8].map((fps) =>
      Array.from({ length: fps * 2 }, (_, i) => [standing, moving(0.4 + i / (fps * 10))]),
    ),
  ])
    assert.equal(run(input).length, 0);
});
test('one episode across detectors, noisy recovery, then sustained standing and a second fall', () => {
  const repeat = [
    ...tilted,
    [low],
    [low],
    [low],
    [standing],
    [low],
    [low],
    [standing],
    [standing],
    [standing],
    ...lost,
  ];
  assert.deepEqual(
    run(repeat).map((e) => e.mode),
    ['descent', 'occluded'],
  );
});
test('motion confirmation is timed in seconds at all supported rates', () => {
  for (const rate of [3, 5, 8]) {
    const n = Math.ceil(0.6 * rate);
    const trail = Array.from({ length: n + 1 }, (_, i) => [
      i === n ? low : standing,
      moving(0.4 + (0.23 * i) / n),
    ]);
    const events = run([[standing], ...trail], rate);
    assert.equal(events.length, 1);
    assert.equal(events[0].mode, 'descent');
    assert.ok(events[0].at - events[0].start >= 0.35);
  }
  assert.equal(run(lost, 1).length, 0);
});
test('a brief tilt followed by two upright observations while sitting cancels confirmation', () => {
  const sitting = { ...standing, y: 0.61 };
  const seq = [[standing], [standing], [low], [low], [sitting], [sitting], [sitting]];
  assert.deepEqual(run(seq), []);
  assert.equal(run([[standing], [low], [sitting], [low], [low]])[0].mode, 'tilt');
});
test('foreshortening while bending cannot redefine the upright reference', () => {
  const shortened = { ...standing, y: 0.41, length: 0.07 };
  const leaning = { ...low, y: 0.49 };
  const seq = [[standing], [standing], [shortened], [leaning], [leaning], [leaning], [leaning]];
  assert.deepEqual(run(seq), []);
});
test('a single inverted torso estimate is not enough for the inverted-pose path', () => {
  const flipped = { ...standing, up: -1, y: 0.68 };
  const path = [
    [standing],
    [standing, moving(0.4)],
    [standing, moving(0.5)],
    [flipped, moving(0.66)],
  ];
  assert.equal(run(path).length, 0);
  assert.equal(run([...path, [flipped, moving(0.72)]])[0].mode, 'descent');
});
test('a slow, controlled lean is rejected even when the final posture stays low', () => {
  const seq = [
    [standing],
    [standing, moving(0.4)],
    ...Array.from({ length: 6 }, (_, i) => [i < 2 ? standing : low, moving(0.4 + (i + 1) * 0.04)]),
  ];
  assert.equal(run(seq).filter((e) => e.kind === 'fall').length, 0);
});
test('a newly visible torso must match the time and location of the descending region', () => {
  const trail = [
    [null, moving(0.22)],
    [null, moving(0.29)],
    [null, moving(0.42)],
  ];
  const end = { ...low, y: 0.42, length: 0.12 };
  assert.equal(run([...trail, [end]])[0].mode, 'landing');
  for (const b of [null, { ...end, x: 1.1 }, { ...end, up: 1 }, { ...end, y: 0.8 }]) {
    assert.equal(run([...trail, [b]]).length, 0);
  }
  assert.equal(run([...trail, [null], [null], [end]]).length, 0);
  assert.equal(run([[null, moving(0.22)], [null, null], [null, moving(0.42)], [end]]).length, 0);
});
test('recovered poses supply missing observations without duplicating time or events', () => {
  const detector = new FallDetector();
  const events = [standing, standing, low, low, low, low, low]
    .map((b, i) => detector.push(i / 5, i === 1 ? b : null, null, b))
    .filter(Boolean);
  assert.deepEqual(
    events.map((e) => e.mode),
    ['recovered'],
  );
  assert.equal(detector.finish(1.4), undefined);
});
test('motion crop clamps edges and maps landmarks back into full-frame coordinates', async () => {
  const { cropWindow, projectCrop } = await import('../src/browser/recover.js');
  const square = cropWindow(640, 480, { x: 1.33, y: 0.02 });
  assert.deepEqual(square, { x: 314, y: 0, side: 326 });
  const pts = projectCrop([{ x: 0.5, y: 0.5, z: 0, visibility: 0.9 }], square, 640, 480);
  assert.equal(pts[0].x, 477 / 640);
  assert.equal(pts[0].y, 163 / 480);
  assert.equal(pts[0].visibility, 0.9);
  assert.deepEqual(cropWindow(480, 640, { x: 0, y: 1 }), { x: 0, y: 314, side: 326 });
});
