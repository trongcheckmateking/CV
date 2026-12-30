import test from 'node:test';
import assert from 'node:assert/strict';
import { seatJobs, seatRates } from '../scripts/seat-samples.js';

test('0.11 uses five new participants, each with eleven actions, and separate exercise videos', () => {
  const pairs = seatJobs('unseen');
  assert.equal(pairs.length, 55);
  for (let subject = 13; subject <= 17; subject++)
    assert.deepEqual(
      pairs.filter((p) => p.subject === subject).map((p) => p.activity),
      Array.from({ length: 11 }, (_, i) => i + 1),
    );
  assert.deepEqual(seatRates('cadence'), [3, 5, 8]);
  assert.deepEqual(seatRates('double'), [5]);
  assert.equal(seatJobs('fitness').length, 5);
  assert.ok(seatJobs('fitness').every((x) => !x.fall && x.id.startsWith('squat-fit')));
  assert.throws(() => seatJobs('development'));
});
