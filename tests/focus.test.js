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

test('a reacquisition crop follows a nearby subject, never an old stationary competitor', async () => {
  const { searchRegion, validRecovery } = await import('../src/core/reacquire.js');
  for (const rate of [3, 5, 8]) {
    const f = new PoseFocus();
    f.pick(0, [seat, walking]);
    const t = 1 / rate;
    f.pick(t, [seat], move(0.41, 0.47));
    const local = { ...move(0.42, 0.52), length: 0.28 };
    const area = searchRegion(f, t, [seat], [seat, local]);
    assert.equal(area.y, local.y);
    assert.ok(validRecovery(area, body(0.4, 0.54), 1));
    assert.ok(!validRecovery(area, seat, 1));
    assert.ok(!validRecovery(area, body(0.42, 0.5, 0.6), 1));
    assert.equal(searchRegion(f, 2, [seat], []), null);
    f.pick(t + 0.1, [body(0.34), body(0.42)]);
    assert.equal(searchRegion(f, t + 0.1, [], []), null);
  }
});

test('projecting a rotated crop preserves orientation and frame aspect', async () => {
  const { mapPatch } = await import('../src/core/reacquire.js');
  const points = [{ x: 0.3, y: 0.6, z: 0.25, visibility: 0.9 }];
  const center = { x: 1.4, y: 0.65 };
  const [p] = mapPatch(points, center, 0.5, -1, 2);
  assert.ok(Math.abs(p.x - 0.675) < 1e-6);
  assert.ok(Math.abs(p.y - 0.55) < 1e-6);
  assert.equal(p.z, 0.0625);
  assert.equal(p.visibility, 0.9);
  assert.equal(mapPatch(points, center, 0.5, 0, 2)[0].y, 0.7);
});

test('one patch cannot prolong a track or alter its velocity, two linked observations can', () => {
  for (const rate of [3, 5, 8]) {
    for (const pair of [false, true]) {
      const f = new PoseFocus(true, true);
      f.pick(0, [walking, seat]);
      const landing = body(0.41, 0.65, 0.1);
      if (pair) f.observePatch(1.5 - 1 / rate, landing);
      f.observePatch(1.5, landing);
      assert.equal(f.last.x, walking.x);
      const result = f.pick(1.5 + 1 / rate, [seat]);
      assert.equal(result.reset, !pair);
      assert.equal(result.body, pair ? null : seat);
      assert.equal(f.patch, null);
    }
  }
});

test('crop evidence expires and is cleared at crossings, resets and raw reappearance', () => {
  const f = new PoseFocus(true, true);
  f.pick(0, [walking, seat]);
  f.observePatch(0.2, walking);
  f.pick(0.4, [body(0.34), body(0.42)]);
  assert.equal(f.patch, null);
  f.observePatch(0.4, walking);
  assert.equal(f.patch, null);
  f.pick(0.6, [walking, seat]);
  f.observePatch(0.8, walking);
  f.pick(1, [walking, seat]);
  assert.equal(f.patch, null);
  f.observePatch(1.2, walking);
  f.observePatch(1.4, walking);
  assert.equal(f.pick(2.8, [seat]).reset, true);
  assert.equal(f.patch, null);
});

test('small stance fluctuations do not override the primary detection on acquisition', () => {
  const primary = body(0.83, 0.6, 0.2, 0.23),
    other = body(0.16, 0.63, 0.16, 0.237);
  assert.equal(new PoseFocus(true, true).pick(0, [primary, other]).body, primary);
  assert.equal(new PoseFocus(true, false).pick(0, [primary, other]).body, other);
  assert.equal(new PoseFocus(true, true).pick(0, [primary, other], move(0.16, 0.63)).body, other);
});

test('nearby persistent foreground wins over motion drifting toward a seated bystander', async () => {
  const { searchRegion, nearRival } = await import('../src/core/reacquire.js');
  const f = new PoseFocus(true, true);
  f.pick(0, [walking, seat]);
  const resting = body(0.48, 0.7);
  f.observePatch(0.4, resting);
  f.observePatch(0.6, resting);
  const shape = { ...move(0.46, 0.74), length: 0.26 };
  const a = searchRegion(f, 0.8, [seat], [shape], move(0.74, 0.5));
  assert.equal(a.x, shape.x);
  assert.ok(nearRival(f, 0.8, [seat], body(0.85, 0.41)));
  assert.ok(!nearRival(f, 0.8, [seat], resting));
});

test('neither end of a recovered torso may come from outside the camera frame', async () => {
  const { validRecovery } = await import('../src/core/reacquire.js');
  const area = { x: 0.55, y: 0.91, last: body(0.55, 0.82), rivals: [] };
  assert.ok(!validRecovery(area, body(0.55, 0.94, 0.19), 1));
  assert.ok(validRecovery(area, body(0.55, 0.87, 0.19), 1));
  const nearEdge = { x: 1.47, y: 0.3, last: body(1.46, 0.34), rivals: [] };
  assert.ok(!validRecovery(nearEdge, { ...body(1.48, 0.3), up: 0 }, 1.5));
  assert.ok(validRecovery(nearEdge, { ...body(1.38, 0.3), up: 0 }, 1.5));
});
