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
