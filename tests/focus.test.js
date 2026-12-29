import test from 'node:test';
import assert from 'node:assert/strict';
import { PoseFocus, poseCandidates } from '../src/core/focus.js';
import { AnalysisSession } from '../src/core/session.js';

const body = (x, y = 0.32, length = 0.14, stance = length) => ({ x, y, up: 1, length, stance });
const seat = body(0.86, 0.4, 0.12, 0.06);
const walking = body(0.38);
const move = (x, y) => ({ x, y, share: 0.04 });

test('focus ignores candidate order, including when the first pose is a seated bystander', () => {
  const focus = new PoseFocus();
  assert.equal(focus.pick(0, [seat, walking]).body, walking);
  assert.equal(focus.pick(0.2, [walking, seat]).body, walking);
  assert.equal(focus.pick(0.4, [seat, walking], move(0.4, 0.34)).body, walking);
});

test('a brief occlusion does not substitute a distant person at 3, 5 or 8 FPS', () => {
  for (const fps of [3, 5, 8]) {
    const f = new PoseFocus();
    f.pick(0, [walking, seat]);
    assert.equal(f.pick(1 / fps, [seat]).body, null);
    const back = f.pick(2 / fps, [seat, walking]);
    assert.equal(back.body, walking);
    assert.equal(back.reset, false);
    assert.equal(f.pick(3 / fps, []).body, null);
  }
});

test('fast descent linked to local motion can outweigh a large change in projected length', () => {
  const f = new PoseFocus();
  f.pick(0, [walking, seat]);
  const landing = body(0.39, 0.66, 0.08);
  assert.equal(f.pick(0.2, [seat, landing], move(0.4, 0.61)).body, landing);
  assert.equal(f.pick(0.4, [seat]).body, null);
});

test('crossing paths use velocity, not the previous rank or the closest static position', () => {
  const f = new PoseFocus();
  f.pick(0, [body(0.2), body(0.78, 0.32, 0.12)]);
  f.pick(0.2, [body(0.32), body(0.65)]);
  f.pick(0.4, [body(0.44), body(0.54)]);
  const next = body(0.56);
  assert.equal(f.pick(0.6, [body(0.43), next]).body, next);
});

test('reject a tie, then restart on a new subject after a long disappearance', () => {
  const f = new PoseFocus();
  f.pick(0, [walking, seat]);
  assert.equal(f.pick(0.2, [body(0.34), body(0.42)]).body, null);
  assert.equal(f.pick(0.4, [seat]).body, null);
  const changed = f.pick(2.5, [seat]);
  assert.equal(changed.reset, true);
  assert.equal(changed.body, seat);
  assert.equal(f.pick(2.7, [seat]).reset, false);
});

test('a new moving subject can take over from a stationary bystander with a clean history', () => {
  const f = new PoseFocus();
  f.pick(0, [seat]);
  f.pick(0.2, [seat]);
  const result = f.pick(0.4, [seat, walking], move(0.36, 0.31));
  assert.equal(result.body, walking);
  assert.equal(result.reset, true);
});

test('candidate indices stay aligned with landmarks, in frame-height units', () => {
  const points = [];
  for (const [i, y] of [
    [11, 0.25],
    [23, 0.39],
    [25, 0.51],
  ])
    points[i] = { x: 0.25, y, visibility: 1 };
  const [person] = poseCandidates([[], points], 2);
  assert.equal(person.index, 1);
  assert.equal(person.x, 0.5);
  assert.ok(person.stance > 0.14);
  assert.deepEqual(poseCandidates([[]], 2), []);
});

test('switching targets never splices an upright reference into a different low pose', () => {
  const high = [],
    low = [];
  for (const [i, offset] of [
    [11, -0.08],
    [23, 0.08],
  ]) {
    high[i] = { x: 0.32, y: 0.3 + offset, visibility: 1 };
    low[i] = { x: 0.53 + offset, y: 0.72, visibility: 1 };
  }
  for (const useZoom of [false, true]) {
    for (const reset of [false, true]) {
      const session = new AnalysisSession({
        pose: true,
        aspect: 1,
        useZoom,
        zone: { x: 0, y: 0, w: 0.1, h: 0.1 },
      });
      const rgba = new Uint8ClampedArray(4);
      session.push(0, high, rgba);
      session.push(0.2, high, rgba);
      const area = session.area;
      if (reset) session.resetTarget();
      assert.equal(session.area, area);
      const alerts = [0.4, 0.6, 0.8, 1, 1.2].flatMap((t) => session.push(t, low, rgba).events);
      assert.equal(alerts.length, reset ? 0 : 1);
    }
  }
});

test('a motion chain can bridge missing poses but a distant burst alone cannot', () => {
  const f = new PoseFocus();
  f.pick(0, [walking, seat]);
  assert.equal(f.pick(0.2, [seat], move(seat.x, seat.y)).body, null);
  f.pick(0.4, [seat], move(0.38, 0.42));
  f.pick(0.6, [seat], move(0.39, 0.61));
  const down = body(0.39, 0.76);
  assert.equal(f.pick(0.8, [seat, down], move(0.38, 0.75)).body, down);
});

test('a known bystander near unrelated motion cannot take over during a gap', () => {
  const f = new PoseFocus();
  const rival = body(0.68, 0.35, 0.12, 0.07);
  f.pick(0, [walking, rival]);
  assert.equal(f.pick(0.2, [rival], move(0.61, 0.35)).body, null);
  assert.equal(f.pick(0.4, [rival], move(0.64, 0.35)).body, null);
  assert.equal(f.pick(0.6, [walking, rival]).body, walking);
});

test('crop association checks every projection and refuses a distant torso', async () => {
  const { nearestCrop } = await import('../src/browser/recover.js');
  const make = (x) => {
    const pts = [];
    pts[11] = { x, y: 0.4, z: 0, visibility: 1 };
    pts[23] = { x, y: 0.6, z: 0, visibility: 1 };
    return pts;
  };
  const rect = { side: 100, x: 50, y: 0 };
  const target = { x: 1, y: 0.5 };
  const best = nearestCrop([make(0.9), make(0.55)], rect, 200, 100, target, 0.16);
  assert.equal(best[11].x, 0.525);
  assert.equal(nearestCrop([make(0.9)], rect, 200, 100, target, 0.16), undefined);
});

test('a new low inverted pose needs spatially linked motion and sustained confirmation', async () => {
  const { invertedLanding } = await import('../src/core/inversion.js');
  const low = { ...walking, y: 0.7, up: -0.95 };
  const samples = [walking, walking, null, null, null, low, low, low].map((b, i) => ({
    t: i / 5,
    body: b,
    region:
      i < 2 || i > 5 ? null : { ...move(0.38, 0.33 + (i - 2) * 0.12), top: 0.2 + (i - 2) * 0.1 },
  }));
  assert.equal(invertedLanding(samples).at, 1.4);
  assert.equal(invertedLanding(samples.slice(0, -1)), undefined);
  for (const bad of [
    samples.map((s) => ({ ...s, region: null })),
    samples.map((s) => ({ ...s, body: s.body === low ? { ...low, up: 0.95 } : s.body })),
    samples.map((s) => ({ ...s, body: s.body === low ? { ...low, x: 0.91 } : s.body })),
    samples.map((s) => ({ ...s, region: s.region && { ...s.region, x: 0.86 } })),
    samples.slice(2),
  ])
    assert.equal(invertedLanding(bad), undefined);
});
