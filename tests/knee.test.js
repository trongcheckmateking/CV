import test from 'node:test';
import assert from 'node:assert/strict';
import { jobs, nameOf, ratesFor } from '../scripts/knee-samples.js';

test('0.10 pairs keep prior and unseen subjects separate, with exactly one source exclusion', () => {
  const prior = jobs('prior'),
    fresh = jobs('new');
  assert.equal(prior.length, 43);
  assert.ok(prior.every((p) => p.subject >= 2 && p.subject <= 5 && nameOf(p) !== 's4-a1'));
  assert.equal(new Set(fresh.map(nameOf)).size, 44);
  for (const s of [6, 7, 8, 9]) {
    assert.deepEqual(
      fresh.filter((p) => p.subject === s).map((p) => p.activity),
      Array.from({ length: 11 }, (_, i) => i + 1),
    );
  }
  assert.deepEqual(ratesFor('new'), [5]);
  assert.deepEqual(ratesFor('rates'), [3, 8]);
  assert.equal(jobs('exercise').length, 4);
  assert.equal(jobs('squat').length, 10);
  assert.throws(() => jobs('unknown'));
});
