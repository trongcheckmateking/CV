import test from 'node:test';
import assert from 'node:assert/strict';
import { searchPerson, distinctPerson } from '../src/core/people-search.js';
import { sparse } from '../scripts/people-samples.js';

function pose(x, y, up = 1, length = 0.14) {
  const dx = (Math.sqrt(1 - up * up) * length) / 2;
  return {
    x,
    y,
    length,
    up,
    shoulder: { x: x - dx, y: y - (length * up) / 2 },
    hip: { x: x + dx, y: y + (length * up) / 2 },
    knee: { x, y: y + 0.17 },
    ankle: { x, y: y + 0.3 },
  };
}
const motion = (x, y, share = 0.04) => ({ x, y, top: y - 0.15, share });
test('look for an additional person only at unexplained motion, on either side', () => {
  for (const x of [0.2, 0.8]) {
    const b = pose(x, 0.4),
      m = motion(1 - x, 0.4);
    assert.equal(searchPerson([], m), undefined);
    assert.equal(searchPerson([b], motion(x, 0.5)), undefined);
    assert.equal(searchPerson([b], { ...m, share: 0.001 }), undefined);
    const area = searchPerson([b], m, m);
    assert.ok(distinctPerson(pose(1 - x, 0.4), area, [b], 1));
    assert.equal(distinctPerson(b, area, [b], 1), false);
    assert.equal(distinctPerson(pose(1 - x, 0.01), { ...area, y: 0.01 }, [b], 1), false);
    assert.equal(distinctPerson(null, area, [b], 1), false);
  }
});
test('sparse extraction reuses unique poses, never invents unselected candidates', () => {
  const row = { motion: null, body: pose(0.3, 0.5), candidates: 1, crop: false };
  assert.equal(sparse(row), undefined);
  for (const patch of [{ body: null }, { crop: true }, { candidates: 2 }])
    assert.equal(sparse({ ...row, ...patch }).redo, true);
  assert.equal(sparse({ ...row, motion: motion(0.8, 0.4) }).redo, false);
});
