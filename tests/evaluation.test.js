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
  assert.deepEqual(fallWindows(2, 3), [{ start: 379 / 120, end: 409 / 120 }]);
  assert.deepEqual(fallWindows(2, 4), [{ start: 395 / 120, end: 425 / 120 }]);
  assert.equal(fallWindows(5, 5)[0].start, 329 / 120);
  assert.equal(fallWindows(1, 8)[0].start, 9);
  for (const id of [0, 9, 1.5, NaN, '2']) assert.throws(() => fallWindows(1, id), RangeError);
});
test('all eight cameras share the same 23 labelled events and differ only in offset', () => {
  for (let camera = 1; camera <= 8; camera++) {
    let total = 0;
    for (let scenario = 1; scenario <= 24; scenario++) {
      const reference = fallWindows(scenario, 1);
      const current = fallWindows(scenario, camera);
      total += current.length;
      for (const [i, { start, end }] of current.entries()) {
        assert.ok(start > 0 && end > start);
        assert.ok(Math.abs(end - start - (reference[i].end - reference[i].start)) < 1e-6);
      }
    }
    assert.equal(total, 23);
  }
});
test('a sofa alert before a fall is a false alarm, and a missed fall still counts', () => {
  const labels = fallWindows(13, 1);
  assert.deepEqual(scoreAlerts(labels, [4.6]), { tp: 0, fp: 1, fn: 1 });
  assert.deepEqual(scoreAlerts(labels, [4.6, 7.2, 7.4]), { tp: 1, fp: 2, fn: 0 });
  assert.deepEqual(scoreAlerts(fallWindows(4, 1), [2.6, 5.4]), { tp: 2, fp: 0, fn: 0 });
  assert.deepEqual(scoreAlerts([], [15.4, 35.6]), { tp: 0, fp: 2, fn: 0 });
  assert.throws(() => scoreAlerts(labels, [NaN]), TypeError);
});
