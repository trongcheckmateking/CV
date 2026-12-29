import { regionAtSample } from '../scripts/audit-pose-region.js';
import { summarizePairs } from '../scripts/report-paired.js';
import { validateMetadata } from '../scripts/paired-upfall.js';
import { returnCheck } from '../scripts/audit-return.js';
import { selectFrames, readTrial } from '../scripts/prepare-upfall.js';
import { measureClip, summarizeClips, trials } from '../scripts/compare-external.js';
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

test('UP-Fall uses source microseconds, keeps the earlier frame on ties and checks trial IDs', () => {
  const csv = [
    'TimeStamps,Subject,Activity,Trial',
    'units',
    ...['00.000000', '00.170000', '00.230000', '00.400001', '09.999999'].map(
      (t) => '2018-07-04T12:04:' + t + ',10,2,1,7',
    ),
  ].join('\r\n');
  const frames = selectFrames(csv, 10, 2);
  assert.equal(frames.length, 50);
  assert.deepEqual(frames[1], { name: 'frame_0002.jpg', errorMs: 30 });
  assert.deepEqual(frames[2], { name: 'frame_0004.jpg', errorMs: 0.001 });
  assert.throws(() => selectFrames(csv, 1, 2));
  assert.throws(() => selectFrames(csv.replace('09.999999', '00.300000'), 10, 2));
  assert.throws(() => selectFrames(csv.replace('09.999999', '02.000000'), 10, 2));
});

test('external study scores clips once, counts repeated alarms and excludes reviews', () => {
  const rows = [0, 0.2].map((t) => ({
    t,
    v04: null,
    single: null,
    v05: null,
    centerY: null,
    up: null,
    review: true,
  }));
  const results = trials('s1').map((clip, i) => ({
    ...clip,
    ...measureClip({
      duration: 0.4,
      rows: rows.map((r) => ({ ...r, v05: [1, 6].includes(i) ? 'tilt' : null })),
    }),
  }));
  const [previous, one, current] = summarizeClips('s1', results);
  assert.equal(previous.detected + one.detected, 0);
  assert.deepEqual(current, {
    version: 'v05',
    falls: 5,
    detected: 1,
    activities: 6,
    flagged: 1,
    falseAlerts: 2,
    alerts: 4,
  });
  assert.throws(() => summarizeClips('s10', results));
  assert.throws(() => summarizeClips('s1', results.slice(1)));
  assert.throws(() => measureClip({ duration: 1, rows }));
  assert.equal(trials('unidata').filter((c) => c.fall).length, 5);
  assert.throws(() => trials('other'));
});

test('return audit needs adjacent upright samples at the original height after an alert', () => {
  const ref = { t: 0, centerY: 0.4, length: 0.2, up: 1 };
  const event = { t: 0.6, v05Start: 0.2, centerY: 0.7, up: 0.1 };
  const missing = { centerY: null, up: null };
  const check = (values) =>
    returnCheck([ref, event, ...values.map((r, i) => ({ ...r, t: 0.8 + i / 5 }))], 1);
  assert.equal(check([ref, ref]), 'returned');
  assert.equal(check([ref]), 'unknown');
  assert.equal(check(Array(6).fill(missing)), 'unknown');
  assert.equal(check(Array(6).fill({ ...ref, centerY: 0.61 })), 'unconfirmed');
  assert.equal(check([ref, missing, ref, missing, missing, ref, ref]), 'unconfirmed');
  assert.equal(returnCheck([event, ref, ref], 0), 'no-reference');
});

test('UP-Fall activity spans cannot cross an unlabeled gap or substitute for a missing event', () => {
  const csv = (labels) =>
    [
      'TimeStamps,Subject,Activity,Trial',
      'units',
      ...labels.map(
        (label, i) =>
          '2018-07-04T12:04:' +
          ['00.000000', '00.300000', '00.500000', '09.999999'][i] +
          ',11,2,1,' +
          label,
      ),
    ].join('\n');
  assert.deepEqual(readTrial(csv([7, 2, 2, 11]), 11, 2).interval, { start: 0.3, end: 0.5 });
  for (const v of [
    [7, 2, 7, 2],
    [7, 7, 11, 11],
  ])
    assert.equal(readTrial(csv(v), 11, 2).interval, null);
  const meta = 'header\n11,2,action,fall,1,1,4\n11,2,action,fall,1,2,4';
  validateMetadata(meta, 11, 2, 4);
  assert.throws(() => validateMetadata(meta, 11, 2, 5));
  assert.throws(() => validateMetadata(meta.replace('1,2,4', '1,1,4'), 11, 2, 4));
});

test('paired views, early alerts, repeats and unscored trials remain separate', () => {
  const rows = [];
  for (const subject of [11, 12])
    for (let activity = 1; activity <= 11; activity++)
      for (const camera of [1, 2]) {
        const fall = activity <= 5;
        const alerts =
          activity === 1
            ? [0.3, 2]
            : activity === 2 && camera === 1
              ? [0.9]
              : activity === 9 && camera === 2
                ? [0.2, 0.8]
                : [];
        const run = (ts) => ({
          samples: 50,
          duration: 10,
          v05: ts.map((at) => ({ at, mode: 'drop' })),
        });
        rows.push({
          id: 'up-s' + subject + '-a' + activity + '-c' + camera,
          subject,
          activity,
          camera,
          fall,
          interval: fall && activity !== 5 ? { start: 1, end: 2 } : null,
          runs: [run(alerts), run([])],
        });
      }
  const { views, pairs } = summarizePairs(rows, 'v05');
  assert.deepEqual(pairs.falls, [6, 2, 0, 2]);
  assert.deepEqual(pairs.activities, [10, 0, 2, 0]);
  assert.deepEqual(views[0].timed, { tp: 4, fp: 2, fn: 4 });
  assert.deepEqual(views[0].strict, { tp: 2, fp: 4, fn: 6 });
  assert.equal(views[0].unscored, 2);
  assert.equal(views[1].fp, 2);
  assert.equal(views[1].timed.fp, 6);
  assert.equal(views[0].changedDecision, 4);
  assert.equal(summarizePairs(rows, 'v05', 1).views[0].tp, 0);
  assert.throws(() => summarizePairs(rows.slice(1), 'v05'));
  assert.throws(() => summarizePairs([rows[1], ...rows.slice(1)], 'v05'));
  rows[0].interval = null;
  assert.throws(() => summarizePairs(rows, 'v05'));
});

test('exploratory seat and mat checks use normalized x and distinguish missing poses', () => {
  assert.equal(regionAtSample(null, 1), 'missing');
  assert.equal(regionAtSample({ x: 1.75, y: 0.4 }, 2), 'right');
  assert.equal(regionAtSample({ x: 0.5, y: 0.7 }, 1), 'mat');
  assert.equal(regionAtSample({ x: 0.9, y: 0.9 }, 1), 'other');
});
