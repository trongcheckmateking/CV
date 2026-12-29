import test from 'node:test';
import assert from 'node:assert/strict';
import { foregroundRegions, silhouette } from '../src/core/silhouette.js';
import { DistantFallDetector } from '../src/core/distant.js';

const tile = () => new Uint8ClampedArray(96 * 72 * 4);
function rectangle(image, x, y, w, h, value = 240) {
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++) {
      const offset = (j * 96 + i) * 4;
      image.fill(value, offset, offset + 3);
    }
  return image;
}
test('foreground axes use physical aspect, remain after motion stops and ignore a smaller patch', () => {
  const background = tile();
  const frame = rectangle(rectangle(tile(), 36, 32, 24, 8), 2, 5, 7, 7);
  const current = silhouette(background, frame, 4 / 3);
  assert.ok(Math.abs(current.x - 2 / 3) < 1e-6);
  assert.ok(Math.abs(current.y - 0.5) < 1e-6);
  assert.ok(Math.abs(Math.abs(current.angle) - 90) < 1e-6);
  assert.ok(current.elongation > 2.9 && current.elongation < 3.1);
  assert.ok(Math.abs(current.share - 192 / (96 * 72)) < 1e-8);
  assert.deepEqual(silhouette(background, frame, 4 / 3), current);
  const tall = silhouette(background, rectangle(tile(), 44, 24, 8, 24), 4 / 3);
  assert.ok(Math.abs(tall.angle) < 1e-6);
  assert.ok(Math.abs(current.length - tall.length) < 1e-6);
});
test('a narrow gap is bridged, opposite frame borders do not wrap, shadows and cuts are ignored', () => {
  const broken = rectangle(rectangle(tile(), 0, 20, 4, 5), 0, 26, 4, 5);
  assert.equal(silhouette(tile(), broken, 1).share, 40 / (96 * 72));
  const edges = rectangle(rectangle(tile(), 0, 20, 4, 5), 92, 20, 4, 5);
  for (const image of [
    tile(),
    edges,
    rectangle(tile(), 2, 2, 24, 24, 36),
    rectangle(tile(), 0, 0, 96, 72),
  ])
    assert.equal(silhouette(tile(), image, 1), null);
  assert.throws(() => silhouette(tile(), [], 1), RangeError);
  assert.throws(() => silhouette(tile(), tile(), 0), RangeError);
});

const standing = { x: 0.45, y: 0.34, length: 0.12, up: 0.95 };
const shape = { x: 0.45, y: 0.39, length: 0.38, angle: 3, elongation: 3 };
const fallen = { ...shape, x: 0.63, angle: 68 };
const side = { ...standing, x: 0.66, up: 0.4 };
function play(rows, rate = 5) {
  const detector = new DistantFallDetector();
  return rows.map(([b, s, extra], i) => detector.push(i / rate, b, null, extra, s)).filter(Boolean);
}
const start = [
  [null, null],
  [standing, shape],
  [standing, shape],
  [standing, shape],
];
const stable = [
  [side, fallen],
  [null, fallen],
  [null, fallen],
];
test('distant fall requires a nearby person, a rapid turn and stable landing at 3, 5, 8 Hz', () => {
  for (const rate of [3, 5, 8]) {
    const result = play([...start, [null, fallen, side], ...Array(8).fill([null, fallen])], rate);
    assert.equal(result.length, 1);
    assert.equal(result[0].mode, 'lateral');
    assert.ok(result[0].at - 4 / rate >= 0.375 - 1e-6);
  }
  assert.deepEqual(play([...start, ...stable.slice(0, 2)]), []);
  assert.deepEqual(play([...start, ...stable], 1), []);
  assert.deepEqual(play([...start, ...stable].map(([, s]) => [null, s])), []);
  assert.deepEqual(play([...start, ...stable].map(([, s]) => [{ ...standing, x: 1.15 }, s])), []);
  assert.deepEqual(
    play([...start, ...stable].map(([p, s]) => [p && { ...p, length: 0.26 }, s])),
    [],
  );
});
test('walking, a slow lean, a break in the track and a quick return are rejected', () => {
  const walk = stable.map(() => [standing, { ...fallen, angle: 0 }]);
  const lean = Array.from({ length: 10 }, (_, i) => [
    standing,
    { ...shape, x: 0.45 + i * 0.02, angle: 3 + i * 7 },
  ]);
  assert.deepEqual(play([...start, ...walk]), []);
  assert.deepEqual(play([...start, ...lean, ...stable]), []);
  assert.deepEqual(play([...start, ...Array(4).fill([null, null]), ...stable]), []);
  assert.deepEqual(play([...start, stable[0], [null, null], stable[2]]), []);
  assert.deepEqual(play([...start, stable[0], [standing, shape], [standing, shape]]), []);
});
test('opposite signs at the horizontal axis describe the same stable position', () => {
  const landing = [89, -89, 87].map((angle) => [side, { ...fallen, angle }]);
  assert.equal(play([...start, ...landing])[0].mode, 'lateral');
});
test('foreshortening needs an intermediate rotation and a sustained change of position', () => {
  const compact = { ...shape, x: 0.67, angle: 5 };
  const short = { ...standing, x: 0.67, length: 0.07 };
  const landing = Array(3).fill([short, compact]);
  assert.deepEqual(play([...start, ...landing]), []);
  assert.equal(play([...start, [side, fallen], ...landing])[0].mode, 'lateral');
});
test('a controlled sit does not prevent a subsequent lateral alert in the same clip', () => {
  const sit = { ...standing, y: 0.52, up: 0.35 };
  const chair = { ...shape, y: 0.56, angle: 80 };
  const sitting = [[null, null], ...start.slice(1), ...Array(5).fill([sit, chair])];
  assert.deepEqual(play(sitting), []);
  const across = { ...chair, x: 0.63, angle: -55 };
  const result = play([...sitting, [{ ...sit, x: 0.65 }, across], [null, across], [null, across]]);
  assert.equal(result.length, 1);
  assert.equal(result[0].mode, 'lateral');
});
test('an occupied reference or absent silhouette preserves the standard posture rule', () => {
  const low = { ...standing, y: 0.55, up: 0.35 };
  const inputs = [
    [standing, shape],
    [standing, shape],
    ...Array(5).fill([low, { ...shape, y: 0.55, angle: 70 }]),
  ];
  assert.equal(play(inputs)[0].mode, 'tilt');
  assert.equal(play(inputs.map(([p]) => [p, null]))[0].mode, 'tilt');
});

test('retain exactly the two largest disjoint regions, including when the largest arrives last', () => {
  const image = rectangle(rectangle(rectangle(tile(), 3, 3, 5, 8), 24, 22, 6, 10), 50, 50, 20, 7);
  const { shape, secondary } = foregroundRegions(tile(), image, 4 / 3);
  assert.deepEqual(silhouette(tile(), image, 4 / 3), shape);
  assert.equal(shape.share, 140 / (96 * 72));
  assert.equal(secondary.share, 60 / (96 * 72));
  assert.ok(Math.abs(secondary.angle) < 1e-6);
  assert.deepEqual(foregroundRegions(tile(), tile(), 1), { shape: null, secondary: null });
  const equal = rectangle(rectangle(tile(), 10, 0, 8, 6), 48, 40, 6, 8);
  const pair = foregroundRegions(tile(), equal, 1);
  assert.ok(pair.shape.x < pair.secondary.x);
  assert.equal(pair.shape.share, pair.secondary.share);
});
