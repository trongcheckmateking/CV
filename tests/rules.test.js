import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FallRule, torso } from '../src/core/fall.js';
import { ZoneRule, changeScore, proximity } from '../src/core/zone.js';
const upright = { x: 0.4, y: 0.4, up: 1, length: 0.25 };
const flat = { x: 0.45, y: 0.8, up: 0.1, length: 0.24 };
function runFall(data) {
  const rule = new FallRule();
  return data.map((body, i) => rule.push(i / 5, body)).filter(Boolean);
}
test('rapid downward transition with sustained horizontal posture produces one flag', () => {
  assert.equal(
    runFall([upright, upright, flat, flat, flat, flat, flat, flat, flat, flat]).length,
    1,
  );
});
test('horizontal only, short dip, slow change and no visible body', () => {
  for (const seq of [
    [flat, flat, flat, flat, flat],
    [upright, flat, flat, upright],
    [
      upright,
      ...Array.from({ length: 10 }, (_, i) => ({ ...flat, y: 0.4 + 0.04 * i, up: 0.65 })),
      flat,
      flat,
      flat,
      flat,
    ],
    [upright, null, null, null, flat, flat, flat, flat],
  ]) {
    assert.equal(runFall(seq).length, 0);
  }
});
test('standing and sitting without horizontal posture', () => {
  assert.equal(runFall([upright, ...Array(20).fill({ ...upright, y: 0.6 })]).length, 0);
});
test('occlusion and a short change produce no event', () => {
  const r = new ZoneRule();
  for (let i = 0; i < 30; i++) assert.equal(r.push(i / 5, 0.8, i < 23 ? 2 : 0), undefined);
  assert.equal(r.push(6, 0), undefined);
});
test('a new zone event can be recorded after restoration', () => {
  const r = new ZoneRule();
  const list = Array.from({ length: 43 }, (_, i) =>
    r.push(i / 5, i < 15 || i >= 25 ? 0.6 : 0),
  ).filter(Boolean);
  assert.deepEqual(
    list.map((x) => x.start),
    [0, 5],
  );
});
test('distinct RGB sample and missing pose', () => {
  assert.equal(changeScore([0, 0, 0, 255], [255, 255, 255, 255]), 1);
  assert.equal(torso(null, 1.5), null);
  assert.equal(proximity(null, {}), 0);
});
test('visible wrist on the protected region pauses the zone timer', () => {
  const box = { x: 0.4, y: 0.4, w: 0.2, h: 0.2 };
  const points = Array(33).fill(null);
  const point = (x, y) => ({ x, y, visibility: 0.9 });
  points[13] = point(0.22, 0.12);
  points[15] = point(0.52, 0.51);
  assert.equal(proximity(points, box), 2);
  points[15] = point(0.34, 0.3);
  assert.equal(proximity(points, box), 1);
  points[15] = point(0.1, 0.1);
  assert.equal(proximity(points, box), 0);
});
