import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeCamera } from '../scripts/report-falls.js';
import { fallWindows, scoreAlerts, matchAlerts } from '../scripts/mcf-labels.js';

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

test('match and report the individual falls in one scene, duplicates and boundaries', () => {
  const bounds = [
    { start: 1, end: 2 },
    { start: 6, end: 7 },
  ];
  assert.deepEqual(matchAlerts(bounds, [0.8, 0.9, 8.5, 8.6]), {
    matches: [0.8, 8.5],
    extra: [0.9, 8.6],
  });
  const rows = Array.from({ length: 24 }, (_, i) => {
    const windows = fallWindows(i + 1, 2);
    return {
      id: 'chute' + String(i + 1).padStart(2, '0') + '-cam2',
      windows,
      events: [],
      priorEvents: [],
      singleTimed: scoreAlerts(windows, []),
    };
  });
  const fourth = rows[3];
  fourth.priorEvents = [{ at: fourth.windows[0].end }];
  fourth.events = [{ at: fourth.windows[1].end + 0.2 }, { at: fourth.windows[1].end + 0.4 }];
  const result = summarizeCamera(rows, 2);
  assert.deepEqual(result.lost, ['04.1']);
  assert.deepEqual(result.gained, ['04.2']);
  assert.equal(result.tp, 1);
  assert.equal(result.fp, 1);
  assert.equal(result.fn, 22);
  assert.equal(result.precision, '50.0%');
  assert.ok(Math.abs(result.median - 0.2) < 1e-9);
  assert.throws(() => summarizeCamera(rows.slice(1), 2));
  assert.throws(() => summarizeCamera(rows, 1));
  fourth.windows = [];
  assert.throws(() => summarizeCamera(rows, 2));
});
