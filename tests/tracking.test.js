import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeYOLOX, packBGR, size } from '../src/core/yolox.js';
import { ItemMonitor } from '../src/core/tracking.js';
import { compareRuns, summarize } from '../src/core/performance.js';
import { eventCSV } from '../src/core/csv.js';

const laptop = (x, confidence = 0.9) => ({ x, y: 0.3, w: 0.2, h: 0.16, id: 63, confidence });
function scenario({ zone, category = 'all', rate = 5, boxes }) {
  const monitor = new ItemMonitor({ rate, zone, category });
  return Array.from({ length: rate * 5 }, (_, i) => monitor.push(i / rate, boxes(i / rate)));
}
const shift = (t) => 0.1 + Math.min(0.44, Math.max(0, (t - 1) * 0.22));
test('YOLOX input layout uses unscaled BGR, output applies per-class NMS and letterbox correction', () => {
  const rgba = new Uint8Array(size * size * 4);
  rgba.set([11, 22, 33, 255]);
  const packed = packBGR(rgba);
  assert.deepEqual([packed[0], packed[size * size], packed[2 * size * size]], [33, 22, 11]);
  const out = new Float32Array(3549 * 85);
  for (let i = 0; i < 3; i++) {
    out.set([13 - i, 10, Math.log(10), Math.log(6), 0.9], i * 85);
    out[i * 85 + 5 + (i === 2 ? 0 : 63)] = 0.9;
  }
  const boxes = decodeYOLOX(out, 416, 208);
  assert.equal(boxes.length, 2);
  assert.equal(boxes[0].id, 63);
  assert.ok(Math.abs(boxes[0].y - 56 / 208) < 0.0001);
  assert.ok(Math.abs(boxes[0].confidence - 0.81) < 0.001);
  assert.throws(() => decodeYOLOX([], 1, 1));
});
test('one event for a persistent movement, even across low confidence detections', () => {
  for (const rate of [3, 5, 8]) {
    const frames = scenario({
      rate,
      boxes: (t) => [laptop(shift(t), t >= 1.4 && t < 1.9 ? 0.18 : 0.9)],
    });
    const events = frames.flatMap((f) => f.events);
    assert.equal(events.length, 1);
    assert.equal(events[0].personNear, false);
    assert.equal(events[0].kind, 'move');
    assert.ok(events[0].at - events[0].start >= 0.5999);
    assert.equal(frames.at(-1).objects[0].track, 1);
    assert.equal(frames.at(-1).objects[0].moved, true);
  }
});
test('missing tracks, jitter, wrong category and late appearances never imply movement', () => {
  for (const options of [
    { boxes: (t) => (t < 1.5 ? [laptop(0.15)] : []) },
    { boxes: (t) => [laptop(0.15 + Math.sin(t) * 0.015)] },
    { boxes: (t) => [laptop(shift(t))], category: '24' },
    { boxes: (t) => (t < 3.2 ? [] : [laptop(shift(t))]) },
    { boxes: (t) => [laptop(shift(t), 0.25)] },
  ]) {
    assert.equal(scenario(options).flatMap((f) => f.events).length, 0);
  }
});
test('zone exit and human proximity are distinct evidence in export', () => {
  const person = { id: 0, x: 0.18, y: 0.12, w: 0.44, h: 0.82, confidence: 0.84 };
  const boxes = (t) => [person, laptop(shift(t))];
  const zone = { x: 0.05, y: 0.2, w: 0.28, h: 0.35 };
  const events = scenario({ boxes, zone }).flatMap((f) => f.events);
  assert.equal(events.length, 1);
  assert.equal(events[0].personNear, true);
  assert.ok(shift(events[0].start) + 0.1 > zone.x + zone.w);
  assert.match(
    eventCSV(events, { rate: 5, category: '63', zone, usePose: false }),
    /Laptop #1","Có"/,
  );
  const coversBoth = { x: 0, y: 0, w: 1, h: 1 };
  assert.equal(scenario({ zone: coversBoth, boxes }).flatMap((f) => f.events).length, 0);
});
test('separate throughput and source FPS, report medians of three independent runs', () => {
  const samples = Array.from({ length: 20 }, (_, i) => ({
    decode: 1,
    pose: 2,
    detect: 3,
    frame: i + 1,
    loadMs: 500,
  }));
  const rows = [3, 5, 8].flatMap((r) =>
    [1, 2, 6].map((seconds) => summarize(r, samples, 4, seconds)),
  );
  const first = compareRuns(rows)[0];
  assert.equal(first.speed, 2);
  assert.equal(first.fps, 10);
  assert.equal(first.p95, 19);
  assert.equal(first.slowest, 6);
  assert.throws(() => compareRuns(rows.slice(1)));
});
