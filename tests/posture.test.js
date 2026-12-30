import test from 'node:test';
import assert from 'node:assert/strict';
import { posture } from '../src/core/posture.js';
import { cohort } from '../scripts/posture-samples.js';

test('posture uses frame height, visible joints only, no imputation', () => {
  const p = [];
  p[11] = { x: 0.1, y: 0.25, visibility: 0.75 };
  p[12] = { x: 0.5, y: 0.25, visibility: 0.2 };
  p[23] = { x: 0.1, y: 0.5, visibility: 0.75 };
  p[25] = { x: 0.15, y: 0.7, visibility: 0.45 };
  p[26] = { x: 0.35, y: 0.8, visibility: 0.6 };
  p[27] = { x: NaN, y: 0.9, visibility: 0.9 };
  const body = posture(p, 2);
  assert.deepEqual(body.shoulder, { x: 0.2, y: 0.25 });
  assert.deepEqual(body.knee, { x: 0.5, y: 0.75 });
  assert.equal(body.ankle, null);
  assert.equal(body.wrist, null);
  assert.equal(body.length, 0.25);
  assert.equal(posture(null, 2), null);
  assert.equal(posture(p, 0), null);
  assert.equal(posture(p, NaN), null);
  p[23].y = NaN;
  assert.equal(posture(p, 2), null);
});
test('fixed development cohorts keep held-out subjects separate', () => {
  for (const [key, count] of Object.entries({ up: 66, urfd: 70, montreal: 36, rates: 12 })) {
    const clips = cohort(key);
    assert.equal(new Set(clips.map((c) => c.id)).size, count);
    assert.equal(clips.length, count);
    assert.ok(clips.every((c) => !/^up-s[2-5]-/.test(c.id)));
    if (key === 'rates') assert.ok(clips.every((c) => /-a[29](-|$)/.test(c.id)));
  }
  assert.throws(() => cohort('unknown'));
});
