import test from 'node:test';
import assert from 'node:assert/strict';
import { BorderRule } from '../src/core/border.js';
import { Continuity } from '../src/core/continuity.js';

function pose(y, up = 1, x = 0.5, length = 0.15) {
  return {
    x,
    y,
    length,
    up,
    shoulder: { x, y: y - (up * length) / 2 },
    hip: { x, y: y + (up * length) / 2 },
    knee: { x, y: y + 0.18 },
    ankle: { x, y: y + 0.29 },
  };
}
function sequence({
  other = false,
  change = false,
  gap = false,
  prior = false,
  ambiguous = false,
  waiting = 0,
  moving = true,
  end = pose(0.92, 0),
} = {}) {
  const rule = new BorderRule();
  const frames = [
    pose(0.57),
    pose(0.57),
    pose(0.57),
    pose(0.59),
    pose(0.72),
    pose(0.87),
    null,
    end,
    end,
  ];
  return frames.map((body, i) => {
    const t = i / 5 + (gap && i >= 6 ? 1 : 0);
    const visible = body ? [{ id: change && i >= 7 ? 3 : 1, body }] : [];
    if (other) visible.push({ id: 2, body: pose(0.82, 0.99, 0.7) });
    const motion = moving && body ? { x: other ? 0.7 : 0.5, y: body.y, share: 0.055 } : null;
    const events =
      prior && i === 5 ? [{ kind: 'fall', mode: 'knee', at: t }] : [{ kind: 'move', at: t }];
    return rule.step(
      t,
      { visible, events, ambiguous: ambiguous && i === 6, waiting, cleared: [] },
      motion,
    );
  });
}
test('border descent needs two supported drops and a measured endpoint, emitted once', () => {
  const a = sequence();
  const fall = a.flatMap((p) => p.events).filter((e) => e.kind === 'fall');
  assert.deepEqual(
    fall.map((e) => [e.at, e.mode, e.person]),
    [[1.4, 'border', 1]],
  );
  assert.equal(a.filter((q) => q.events[0].kind === 'move').length, 9);
});
test('reject a squat, a missing endpoint, unrelated motion, track or clock changes and duplicate alerts', () => {
  for (const config of [
    { end: pose(0.92) },
    { end: pose(0.74, 0) },
    { end: null },
    { change: true },
    { ambiguous: true },
    { other: true },
    { moving: false },
    { gap: true },
    { prior: true },
    { waiting: 1 },
  ])
    assert.equal(
      sequence(config)
        .flatMap((q) => q.events)
        .filter((e) => e.mode === 'border').length,
      0,
    );
  assert.throws(() => new BorderRule().step(NaN, {}));
});

const actor = (id, body = pose(0.41)) => ({ id, body });
function gap(first = [actor(1)], options) {
  const rule = new Continuity(options);
  function frame(t, visible = [], { ambiguous = false, events = [], patch } = {}) {
    const data = { visible, primary: visible[0]?.id, events, ambiguous };
    const plan = rule.plan(t, data);
    return rule.apply(t, data, plan, patch && { body: patch, index: visible.length });
  }
  frame(0, first);
  frame(0.2, first);
  for (const t of [0.4, 0.6, 0.8]) frame(t);
  return frame;
}
test('a unique new track can keep a display ID without retiming events or changing other observations', () => {
  const f = gap();
  assert.equal(f(1).searched, false);
  const move = { kind: 'move', at: 1.2 };
  const fall = { kind: 'fall', at: 1.2, person: 3, detail: 'Quỹ đạo #3 · thử' };
  const r = f(1.2, [actor(3, pose(0.7))], { events: [move, fall] });
  assert.equal(r.joined, 1);
  assert.equal(r.primary, 1);
  assert.equal(r.visible[0].id, 1);
  assert.equal(r.events[0], move);
  assert.deepEqual(r.events[1], { ...fall, person: 1, detail: 'Quỹ đạo #1 · thử' });
  assert.equal(fall.person, 3);
  assert.equal(f(1.4, [actor(3, pose(0.72))]).primary, 1);
});
test('local poses are single frame only, never refresh a track or raise an alarm', () => {
  const f = gap();
  f(1);
  for (const t of [1.2, 1.4]) {
    const r = f(t, [], { patch: pose(0.64) });
    assert.ok(r.searched && r.found);
    assert.equal(r.visible[0].id, 1);
    assert.deepEqual(r.events, []);
  }
  assert.equal(f(1.6, [], { patch: pose(0.64) }).found, false);
  const g = gap(undefined, { join: false });
  g(1);
  assert.match(g(1.2, [], { patch: pose(0.64) }).visible[0].id, /^L/);
  const h = gap(undefined, { search: false });
  h(1);
  assert.equal(h(1.2).searched, false);
});
test('reject swapped people, crossings, conflicting candidates and proximity to another track', () => {
  const other = actor(2, pose(0.41, 1, 0.82));
  const pair = gap([actor(1), other]);
  pair(1);
  assert.equal(pair(1.2, [actor(3), actor(4, other.body)]).joined, 0);
  const f = gap();
  f(1, [], { ambiguous: true });
  assert.equal(f(1.2, [actor(3)]).joined, 0);
  const g = gap();
  g(1);
  assert.equal(g(1.2, [actor(3), actor(4, pose(0.72))]).joined, 0);
  const h = gap([actor(1), other]);
  h(1, [actor(2)]);
  assert.equal(h(1.2, [actor(3), other]).joined, 0);
  const j = gap();
  j(1);
  assert.equal(j(1.2, [actor(3, pose(0.69, 1, 0.65))], { patch: pose(0.7) }).found, false);
});
test('a fall towards camera needs leg evidence for an inverted torso, reject bending, rises and reversals', () => {
  const flipped = pose(0.65, -1);
  for (const body of [
    flipped,
    pose(0.64, 0.2),
    pose(0.28),
    pose(0.51, 1, 0.8),
    pose(0.45, 1, 0.5, 0.03),
  ]) {
    const f = gap();
    f(1);
    assert.equal(f(1.2, [actor(3, body)]).joined, 0);
  }
  flipped.knee.y = 0.45;
  const f = gap();
  f(1);
  assert.equal(f(1.2, [actor(3, flipped)]).joined, 1);
});
test('seek or a discontinuity resets continuity state', () => {
  for (const t of [0, 0.8, 1.4]) {
    const f = gap();
    assert.equal(f(t, [actor(3)]).joined, 0);
  }
  assert.throws(() => gap()(NaN));
});
