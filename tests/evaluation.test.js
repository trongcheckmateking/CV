import test from 'node:test';
import assert from 'node:assert/strict';
import { fallWindows, scoreAlerts } from '../scripts/mcf-labels.js';

test('MCF annotations use the corrected periods and camera offsets on the original timebase', () => {
  assert.deepEqual(fallWindows(14, 1), [{ start: 1040 / 120, end: 1080 / 120 }]);
  assert.deepEqual(fallWindows(18, 2), [{ start: 682 / 120, end: 707 / 120 }]);
  assert.equal(fallWindows(6, 2)[0].start, 683 / 120);
  assert.equal(fallWindows(4, 1).length, 2);
  assert.deepEqual(fallWindows(24, 2), []);
  assert.throws(() => fallWindows(0, 1), RangeError);
  assert.throws(() => fallWindows(1, 3), RangeError);
});
test('a sofa alert before a fall is a false alarm, and a missed fall still counts', () => {
  const labels = fallWindows(13, 1);
  assert.deepEqual(scoreAlerts(labels, [4.6]), { tp: 0, fp: 1, fn: 1 });
  assert.deepEqual(scoreAlerts(labels, [4.6, 7.2, 7.4]), { tp: 1, fp: 2, fn: 0 });
  assert.deepEqual(scoreAlerts(fallWindows(4, 1), [2.6, 5.4]), { tp: 2, fp: 0, fn: 0 });
  assert.deepEqual(scoreAlerts([], [15.4, 35.6]), { tp: 0, fp: 2, fn: 0 });
  assert.throws(() => scoreAlerts(labels, [NaN]), TypeError);
});
