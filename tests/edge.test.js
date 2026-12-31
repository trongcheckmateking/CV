import test from 'node:test';
import assert from 'node:assert/strict';
import { BorderRule } from '../src/core/border.js';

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
