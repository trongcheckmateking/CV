import test from 'node:test';
import assert from 'node:assert/strict';
import { localize } from '../scripts/compare-focus.js';
import { summarizePairs } from '../scripts/report-paired.js';

test('the localization audit separates missing, wrong zone and direct switches', () => {
  const seat = { x: 0.9, y: 0.4 },
    high = { x: 0.5, y: 0.33 },
    low = { x: 0.4, y: 0.7 };
  assert.deepEqual(localize(11, 1, [high, seat, null, low, { x: 0.1, y: 0.6 }, seat]), {
    target: 2,
    right: 2,
    missing: 1,
    other: 1,
    switches: 1,
  });
  assert.throws(() => localize(11, 2, [seat]));
  assert.throws(() => localize(10, 5, Array(6).fill(seat)));
  assert.throws(() => localize(11, 5, Array(6).fill({ x: NaN, y: 1 })));
});

test('paired scoring accepts real v0.6 alerts only and keeps both passes separate', () => {
  const rows = [];
  for (const subject of [11, 12])
    for (let activity = 1; activity <= 11; activity++)
      for (const camera of [1, 2]) {
        const fall = activity <= 5;
        const runs = [0, 1].map((pass) => ({
          duration: 10,
          samples: 50,
          v06: fall && (camera === 1 || pass === 1) ? [{ at: 2, mode: 'tilt' }] : [],
        }));
        rows.push({
          subject,
          camera,
          activity,
          fall,
          interval: fall ? { start: 1, end: 2 } : null,
          id: 'up-s' + subject + '-a' + activity + '-c' + camera,
          runs,
        });
      }
  assert.deepEqual(summarizePairs(rows, 'v06').pairs.falls, [0, 10, 0, 0]);
  assert.deepEqual(summarizePairs(rows, 'v06', 1).pairs.falls, [0, 0, 0, 10]);
  assert.equal(summarizePairs(rows, 'v06').views[1].changedDecision, 10);
  assert.throws(() => summarizePairs(rows, 'v05'));
});

test('measure the source of gains, including switches from a good pose to a distractor', async () => {
  const { compareTrace, compareSamples } = await import('../scripts/compare-reacquisition.js');
  const from = ['right', 'other', 'target', 'missing', 'target', 'target'];
  const to = ['target', 'missing', 'right', 'target', 'target', 'target'];
  assert.deepEqual(compareTrace(from, to), {
    'right-target': 1,
    'other-missing': 1,
    'target-right': 1,
    'missing-target': 1,
    'target-target': 2,
  });
  assert.throws(() => compareTrace([], to));
  assert.throws(() => compareTrace(from, [...to.slice(1), 'estimate']));
  const a = { id: 'x', samples: 3, frames: [12, 34, 56] };
  assert.equal(compareSamples(a, { ...a, frames: [12, 35, 56] }), 1);
  assert.throws(() => compareSamples(a, { ...a, id: 'y' }));
  assert.throws(() => compareSamples(a, { ...a, frames: [12, 34] }));
});
