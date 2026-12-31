import test from 'node:test';
import assert from 'node:assert/strict';
import { Tracks, features, uniqueBodies, crops, score } from '../src/core/sequence.js';
import model from '../src/core/sequence-model.json' with { type: 'json' };
export const pose = (x, y = 0.45, up = 1, color = [1, 0]) => ({
  x,
  y,
  up,
  length: 0.17,
  color,
  shoulder: { x, y: y - 0.085 * up },
  hip: { x, y: y + 0.085 * up },
  ankle: null,
  knee: null,
});
test('removes duplicate crop detections, preserves separated people', () => {
  assert.equal(uniqueBodies([pose(0.42), pose(0.44), pose(1.2), pose(2.1)], 2).length, 2);
  assert.deepEqual(crops(224, 224), []);
  const [left, right] = crops(448, 224);
  assert.ok(left.width > right.x && right.x + right.width === 448);
});
test('two IDs retain their own histories in reversed order and after short occlusion', () => {
  const a = new Tracks();
  a.step(0, [pose(0.2), pose(0.8)]);
  assert.deepEqual(
    a.step(0.2, [pose(0.78), pose(0.23)]).map((p) => p.id),
    [2, 1],
  );
  a.step(0.4, []);
  const [p] = a.step(1.2, [pose(0.25)]);
  assert.equal(p.id, 1);
  assert.equal(p.hist.length, 1);
  assert.equal(p.recovered, true);
  assert.notEqual(a.step(2.2, [pose(0.25, 0.45, 1, [0, 1])])[0].id, 1);
  assert.throws(() => a.step(2.2, []));
});
test('does not force a tie or reuse IDs after a long absence', () => {
  const a = new Tracks();
  a.step(0, [pose(0.3), pose(0.5)]);
  assert.equal(a.step(1, [pose(0.4)])[0].id, 3);
  assert.equal(a.step(3, [pose(0.4)])[0].id, 4);
});
test('sequence requires an upright history and a real drop', () => {
  const a = new Tracks();
  for (let i = 0; i < 6; i++) a.step(i / 5, [pose(0.45)]);
  assert.equal(features(a.pool[0].hist), undefined);
  a.step(1.2, [pose(0.45, 0.6, 0.7)]);
  const [q] = a.step(1.4, [pose(0.45, 0.76, 0.05)]);
  const x = features(q.hist);
  assert.equal(x.length, model.weights.length);
  assert.ok(score(x, model) > model.threshold);
  assert.equal(score(undefined, model), 0);
});
