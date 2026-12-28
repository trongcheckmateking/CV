import test from 'node:test';
import assert from 'node:assert/strict';
import { silhouette } from '../src/core/silhouette.js';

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
