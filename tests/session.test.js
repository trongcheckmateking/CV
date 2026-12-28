import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AnalysisSession } from '../src/core/session.js';
import { eventCSV } from '../src/core/csv.js';
import { FallRule } from '../src/core/fall.js';

const zone = { x: 0.1, y: 0.1, w: 0.3, h: 0.3 };
test('timestamps must increase, tile samples must be consistent, sessions are isolated', () => {
  const s = new AnalysisSession({ pose: false, zone, aspect: 1 });
  const tile = new Uint8Array([0, 0, 0, 255]);
  s.push(0, null, tile);
  tile.fill(255);
  assert.equal(s.push(1, null, tile).score, 1);
  assert.throws(() => s.push(1, null, tile), RangeError);
  assert.throws(() => s.push(2, null, []), RangeError);
  assert.equal(s.push(2, null, tile).events.length, 0);
  const { events } = s.push(3, null, tile);
  assert.equal(events[0].start, 1);
  assert.equal(events[0].at, 3);
  const next = new AnalysisSession({ pose: false, zone, aspect: 1 });
  assert.equal(next.push(0, null, tile).score, 0);
});
test('a large vertical drop without rotation, repeated sampling rates', () => {
  for (const fps of [3, 5, 8]) {
    const rule = new FallRule(),
      events = [];
    for (let i = 0; i < fps * 4; i++) {
      const evt = rule.push(i / fps, { x: 0.5, y: i < fps ? 0.32 : 0.74, up: 0.95, length: 0.25 });
      if (evt) events.push(evt);
    }
    assert.equal(events.length, 1);
    assert.equal(events[0].mode, 'drop');
  }
});
test('a gap alone cannot confirm a fall', () => {
  const rule = new FallRule();
  const trace = [
    { x: 0.4, y: 0.4, up: 1, length: 0.2 },
    { x: 0.4, y: 0.72, up: 0.1, length: 0.18 },
    null,
    null,
    null,
    null,
    null,
    null,
  ];
  assert.equal(trace.map((b, i) => rule.push(i / 5, b)).filter(Boolean).length, 0);
});
test('CSV exports the snapshot settings and escapes double quotes', () => {
  const text = eventCSV([{ start: 1.5, at: 2.5, kind: 'fall', label: 'Đúng', detail: 'Thử "A"' }], {
    zone: null,
    rate: 5,
    usePose: true,
  });
  assert.match(text, /"Đúng","5","1"/);
  assert.ok(text.includes('Thử ""A""'));
});
test('an unstable shoulder angle after a downward turn can still be reviewed', () => {
  const rule = new FallRule();
  const samples = [
    { x: 0.4, y: 0.35, up: 1, length: 0.2 },
    { x: 0.45, y: 0.62, up: 0.35, length: 0.18 },
    null,
    { x: 0.53, y: 0.68, up: -0.9, length: 0.18 },
    { x: 0.54, y: 0.67, up: 0.76, length: 0.17 },
  ];
  assert.equal(samples.map((b, i) => rule.push(i / 5, b)).filter(Boolean).length, 1);
});
test('only a pose-enabled session combines frame motion with landmarks and exports its evidence', () => {
  const points = (y) => {
    const pts = Array(33).fill(null);
    pts[11] = { x: 0.5, y: y - 0.09, visibility: 0.9 };
    pts[23] = { x: 0.5, y: y + 0.09, visibility: 0.9 };
    return pts;
  };
  const transition = [
    [points(0.4), null],
    [points(0.4), 0.4],
    [points(0.48), 0.51],
    [null, 0.63],
    [null, 0.77],
  ];
  for (const pose of [true, false]) {
    const session = new AnalysisSession({ pose, aspect: 1 });
    const events = transition.flatMap(
      ([pts, y], i) =>
        session.push(i / 5, pts, null, [], y ? { x: 0.5, y, top: y - 0.1 } : null).events,
    );
    assert.equal(events.length, pose ? 1 : 0);
    if (pose) {
      assert.equal(events[0].mode, 'occluded');
      assert.match(eventCSV(events, { rate: 5, usePose: true }), /"occluded"/);
      assert.equal(session.fall.finish(1), undefined);
    }
  }
});
test('a distant session consumes the foreground and recovered torso once, with opt-in and CSV provenance', () => {
  const points = (x) => {
    const pts = Array(33).fill(null);
    pts[11] = { x, y: 0.28, visibility: 0.9 };
    pts[23] = { x, y: 0.4, visibility: 0.9 };
    return pts;
  };
  const upright = { x: 0.4, y: 0.36, angle: 0, length: 0.32, elongation: 3 };
  const rotated = { ...upright, x: 0.59, angle: -60 };
  for (const [pose, useZoom] of [
    [true, true],
    [true, false],
    [false, true],
  ]) {
    const session = new AnalysisSession({ pose, useZoom, aspect: 1 });
    const events = [null, upright, upright, upright, rotated, rotated, rotated].flatMap(
      (shape, i) =>
        session.push(
          i / 5,
          shape === upright ? points(0.4) : null,
          null,
          [],
          null,
          i === 4 ? points(0.59) : null,
          shape,
        ).events,
    );
    assert.equal(events.length, pose && useZoom ? 1 : 0);
    if (events.length) {
      assert.equal(events[0].mode, 'lateral');
      assert.match(eventCSV(events, { rate: 5, usePose: pose, useZoom }), /"lateral","1"/);
    }
  }
});

test('only the wide-view session confirms an oblique fall, including its evidence in CSV', () => {
  const pose = (left, right) => {
    const points = Array(33).fill(null);
    points[11] = { ...left, visibility: 1 };
    points[23] = { ...right, visibility: 1 };
    return points;
  };
  const upright = pose({ x: 0.5, y: 0.29 }, { x: 0.5, y: 0.41 });
  const lying = pose({ x: 0.67, y: 0.58 }, { x: 0.55, y: 0.58 });
  const shape = { x: 0.61, y: 0.58, length: 0.4, angle: 52, elongation: 1.8, share: 0.03 };
  const motion = { x: 0.58, y: 0.52, top: 0.32, share: 0.05 };
  for (const useZoom of [true, false]) {
    const session = new AnalysisSession({ pose: true, useZoom, aspect: 1 });
    const events = [null, upright, upright, lying, null, lying].flatMap(
      (body, i) =>
        session.push(i / 5, body, null, [], i === 3 ? motion : null, null, i >= 3 ? shape : null)
          .events,
    );
    assert.equal(events.length, useZoom ? 1 : 0);
    if (useZoom) {
      assert.match(eventCSV(events, { rate: 5, usePose: true, useZoom }), /"oblique","1"/);
      assert.equal(session.fall.finish(1.1), undefined);
    }
  }
});
