import test from 'node:test';
import assert from 'node:assert/strict';
import { Watch, Room, Cadence, FollowUp } from '../src/core/watch.js';
const body = (x, y, up) => ({
  x,
  y,
  length: 0.17,
  up,
  shoulder: { x, y: y - 0.085 * up },
  hip: { x, y: y + 0.085 * up },
  ankle: up === 1 ? { x, y: y + 0.35 } : null,
});
test('camera scale learned per strip, expires and cannot hide a fall in a rest area', () => {
  const r = new Room();
  let q;
  for (let i = 0; i < 5; i++) q = r.observe(0.2, body(0.2, 0.45, 1), i);
  assert.equal(q.length, 0.17);
  assert.equal(r.observe(0.7, body(0.7, 0.45, 1), 6), undefined);
  assert.equal(r.observe(0.2, body(0.2, 0.45, 1), 69), undefined);
  const w = new Watch({ aspect: 2, rest: { x: 0, y: 0.5, w: 0.5, h: 0.5 } });
  for (let i = 0; i < 6; i++) w.step(i / 5, [body(0.4, 0.45, 1), body(1.5, 0.45, 1)]);
  const first = w.step(1.2, [body(0.4, 0.6, 0.7), body(1.5, 0.6, 0.7)]);
  assert.deepEqual(
    first.events.map((e) => [e.kind, e.id, e.rest]),
    [
      ['fall', 1, true],
      ['fall', 2, false],
    ],
  );
});
test('lost, moving, still and upright are distinct with a continuous observation clock', () => {
  const q = new FollowUp(),
    flat = body(0.5, 0.75, 0),
    upright = body(0.5, 0.45, 1);
  const step = (t, b, events = []) => {
    q.step(t, b ? [{ id: 1, body: b }] : [], events);
    return events.map((e) => e.kind);
  };
  step(0, flat, [{ kind: 'fall', id: 1 }]);
  assert.deepEqual(step(0.2, { ...flat, x: 0.57 }), ['moving']);
  for (let i = 2; i <= 26; i++) assert.deepEqual(step(i / 5, flat), []);
  assert.deepEqual(step(5.4, flat), ['still']);
  assert.deepEqual(step(5.6, flat), []);
  for (let i = 29; i < 33; i++) step(i / 5, upright);
  assert.deepEqual(step(6.6, upright), ['up']);
  assert.deepEqual(step(8), []);
  step(10, flat, [{ kind: 'fall', id: 1 }]);
  assert.deepEqual(step(11), ['lost']);
  assert.deepEqual(step(12), []);
});
test('long gap does not count as immobility', () => {
  const q = new FollowUp(),
    events = [],
    p = { id: 5, body: body(0.4, 0.7, 0) };
  for (const t of [0, 1, 7, 7.2]) q.step(t, [p], events);
  assert.deepEqual(events, []);
});
test('motion increases sampling, idle still probes and paces computation', () => {
  const c = new Cadence();
  assert.ok(c.due(0, false, true));
  assert.ok(!c.due(0.15, false, true));
  assert.ok(c.due(0.2, true, true));
  assert.equal(c.rate, 8);
  assert.ok(c.due(3, false, true));
  assert.equal(c.rate, 2);
});
test('continuous mode arms objects arriving after startup and distinguishes a person nearby', () => {
  for (const person of [true, false]) {
    const w = new Watch({ aspect: 1, items: true }),
      events = [];
    for (let i = 0; i < 22; i++) {
      const x = 0.2 + Math.max(0, Math.min(i - 6, 8)) * 0.016;
      const boxes = [{ id: 63, x, y: 0.3, w: 0.13, h: 0.13, confidence: 0.92 }];
      if (person) boxes.push({ id: 0, x, y: 0.18, w: 0.25, h: 0.66, confidence: 0.89 });
      events.push(...w.step(12 + i / 5, [], boxes).events);
    }
    assert.deepEqual(
      events.map((e) => e.kind),
      [person ? 'carry' : 'move'],
    );
  }
});

import { SceneDescent, DescentWindow, descentScore } from '../src/core/descent-window.js';
import { metrics } from '../scripts/rc2-study.js';
const move = (x) => ({ motion: { x, y: 0.6, top: 0.42, share: 0.08 } });
test('motion uses bounded causal history, expires after interruption and keeps missing silhouette finite', () => {
  const q = new DescentWindow();
  assert.equal(q.push(0, move(0.4)), undefined);
  const x = q.push(0.2, move(0.6));
  assert.equal(x.length, 90);
  assert.ok(x.every(Number.isFinite));
  assert.ok(descentScore(x, { bias: 0, trees: [[0, 0.5, -1, 1]] }) > 0.5);
  assert.equal(q.push(3, move(0.5)), undefined);
  assert.equal(q.rows.length, 1);
});
test('scene evidence waits a sample, requires recent people and avoids assigning a bystander or ambiguous ID', () => {
  for (const mode of ['none', 'edge', 'far', 'near', 'ambiguous', 'pose', 'gap']) {
    const scene = new SceneDescent({ bias: 5, trees: [] }, 0.93);
    const p = { id: 7, body: body(mode === 'far' ? 0.95 : 0.5, 0.6, 1) };
    const people = mode === 'none' ? [] : mode === 'ambiguous' ? [p, { ...p, id: 8 }] : [p];
    const signal = move(mode === 'edge' ? 0.05 : 0.5);
    const events = [];
    for (const t of [0, 0.2]) scene.combine(t, people, events, signal, 1);
    assert.deepEqual(events, []);
    if (mode === 'pose') events.push({ kind: 'fall', id: 7, x: 0.5 });
    scene.combine(mode === 'gap' ? 2 : 0.4, people, events, {}, 1);
    if (['none', 'ambiguous', 'edge', 'gap'].includes(mode)) assert.equal(events.length, 0);
    else {
      assert.equal(events.length, 1);
      assert.equal(events[0].id, mode === 'far' ? undefined : 7);
      assert.equal(events[0].source, mode === 'pose' ? undefined : 'motion');
      const repeats = [];
      for (const t of [0.6, 0.8, 1]) scene.combine(t, people, repeats, signal, 1);
      assert.deepEqual(repeats, []);
    }
  }
});
test('evaluation retains duplicates, early and late alarms, counts negative clips once', () => {
  const a = { interval: { start: 1, end: 2 }, fall: true };
  const m = metrics(
    [
      { ...a, r: [0.9, 1, 2, 2.1] },
      { ...a, r: [] },
      { fall: false, r: [1, 2] },
    ],
    'r',
  );
  assert.deepEqual([m.tp, m.fn, m.fp, m.negative, m.p95], [1, 1, 5, 1, 0]);
});

test('a fast descent retains the unique cue ID, never transfers it to a replacement', () => {
  for (const id of [3, 4]) {
    const s = new SceneDescent({ bias: 5, trees: [] }, 0.93);
    const p = { id: 3, body: body(0.5, 0.6, 1) },
      events = [];
    for (const t of [0, 0.2]) s.combine(t, [p], events, move(0.5), 1);
    const q = { id, body: body(0.5, id === 3 ? 0.94 : 0.6, 1) };
    s.combine(0.4, [q], events, {}, 1);
    assert.equal(events.length, 1);
    assert.equal(events[0].id, id === 3 ? 3 : undefined);
    assert.equal(q.alert, id === 3 ? 0.4 : undefined);
  }
});

test('wide scene motion never joins alerts across two tracks even after one disappears', () => {
  const s = new SceneDescent({ bias: 5, trees: [] }, 0.93);
  const people = [
    { id: 4, body: body(0.5, 0.6, 1) },
    { id: 7, body: body(1.5, 0.6, 1) },
  ];
  const events = [];
  for (const t of [0, 0.2, 0.4, 0.6])
    s.combine(t, t < 0.4 ? people : people.slice(0, 1), events, move(0.5), 2);
  assert.deepEqual(events, []);
  events.push({ id: 4, kind: 'fall', x: 0.25 }, { id: 7, kind: 'fall', x: 0.75 });
  s.combine(0.8, people, events, move(1), 2);
  assert.deepEqual(
    events.map((e) => e.id),
    [4, 7],
  );
});

import { TileSchedule } from '../src/core/watch.js';
test('dual mode probes for new arrivals and increases crop frequency for gaps and multiple people', () => {
  const s = new TileSchedule();
  assert.equal(s.due(0, 1, true), true);
  assert.equal(s.due(0.5, 1, true), false);
  assert.equal(s.due(0.625, 1, true), true);
  assert.equal(s.due(0.75, 0, true), false);
  assert.equal(s.due(0.875, 0, true), true);
  s.observe(
    1,
    [],
    [0, 1].map(() => ({ id: 0, confidence: 0.9 })),
  );
  assert.equal(s.due(1.125, 1, true), true);
  assert.equal(s.due(1.25, 1, false), true);
  assert.equal(s.due(1.5, 2, false), false);
  assert.equal(s.due(3, 1, true), true);
  assert.equal(s.due(3.25, 1, true), false);
});
test('rapid vertical motion before pose recovery emits now and keeps the prior track anonymous', () => {
  const p = { id: 12, body: body(0.46, 0.4, 1) };
  for (const mode of ['enabled', 'control', 'standing', 'edge', 'ambiguous', 'gap']) {
    const s = new SceneDescent({ bias: 0.25, trees: [] }, 0.93, mode !== 'control');
    delete p.alert;
    const events = [];
    for (let i = 0; i < 3; i++) {
      const motion = {
        x: mode === 'edge' ? 0.05 : 0.46,
        y: 0.4 + 0.13 * i,
        top: 0.23 + 0.11 * i,
        share: 0.05,
      };
      const t = i / 5 + (mode === 'gap' && i === 2 ? 2 : 0);
      const people =
        mode === 'ambiguous' ? [p, { ...p, id: 7 }] : mode === 'standing' || i === 0 ? [p] : [];
      s.combine(t, people, events, { motion }, 1);
    }
    if (mode !== 'enabled') {
      assert.deepEqual(events, [], mode);
      continue;
    }
    assert.equal(events.length, 1);
    assert.equal(events[0].id, undefined);
    assert.equal(events[0].at, 0.4);
    assert.equal(p.alert, 0.4);
    assert.deepEqual(events[0].evidence, {
      cue: 'rapid',
      dropPct: 26,
      spanMs: 400,
      poseVisible: false,
    });
    const q = { id: 13, body: body(0.49, 0.71, 0.12) };
    const next = [{ kind: 'fall', id: 13, x: 0.49 }];
    s.combine(0.6, [q], next, move(0.49), 1);
    assert.equal(next[0].id, 13);
    assert.equal(q.alert, undefined);
  }
});

import { exposureGain, brighten } from '../src/core/exposure.js';
test('exposure is capped, preserves alpha, ignores isolated bright noise and leaves daylight alone', () => {
  const img = new Uint8ClampedArray(Array.from({ length: 100 }, () => [10, 24, 80, 255]).flat());
  img.set([255, 255, 255, 255]);
  const gain = exposureGain(img);
  assert.equal(gain, 4.5);
  brighten(img, gain);
  assert.deepEqual([...img.slice(4, 8)], [45, 108, 255, 255]);
  assert.equal(exposureGain(img), 1);
});

import { poseEvidence, explainFall } from '../src/core/reasons.js';
test('explanations use observed distances, time and inclination without raw coordinates', () => {
  const evidence = poseEvidence([
    { t: 0, b: body(0.44, 0.5, 1) },
    { t: 0.4, b: body(0.42, 0.72, 0) },
  ]);
  assert.deepEqual(evidence, { cue: 'pose', dropPct: 22, spanMs: 400, angle: 90 });
  assert.match(explainFall({ evidence }), /22%.*400 ms.*90°/);
  assert.match(
    explainFall({
      source: 'motion',
      evidence: { cue: 'rapid', dropPct: 25, spanMs: 600, poseVisible: false },
    }),
    /25%.*600 ms.*Chưa xác định/,
  );
  assert.equal(explainFall({ detail: 'Hạ thấp.' }), 'Hạ thấp.');
});
