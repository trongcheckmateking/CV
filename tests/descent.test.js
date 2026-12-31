import test from 'node:test';
import assert from 'node:assert/strict';
import { descentTarget } from '../src/core/axis-return.js';

test('only retry a failed search during measured vertical growth and downward movement', () => {
  const previous = { angle: 4, elongation: 3, share: 0.025, length: 0.32, x: 0.48, y: 0.41 };
  const shape = { ...previous, y: 0.48, length: 0.4 };
  const frame = { shape, motion: { x: 0.49, y: 0.49, share: 0.03 }, searched: true, local: null };
  assert.deepEqual(descentTarget(frame, previous, 0.2), { x: 0.48, y: 0.48 });
  for (const change of [
    { searched: false },
    { local: {} },
    { motion: null },
    { motion: { x: 0.8, y: 0.49, share: 0.05 } },
    { shape: { ...shape, angle: 80 } },
    { shape: previous },
    { shape: null },
  ])
    assert.equal(descentTarget({ ...frame, ...change }, previous, 0.2), undefined);
  for (const dt of [-0.1, 0, 0.401, Infinity])
    assert.equal(descentTarget(frame, previous, dt), undefined);
  assert.equal(descentTarget(frame, null, 0.2), undefined);
});
