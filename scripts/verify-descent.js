// Re-run the masked videos through the new browser pipeline, including
// frames that had no pose in v0.14. Verify display and hint parity directly.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { references, masked, maskFile, additional } from './edge-study.js';
import { referenceIndices } from './audit-people.js';
const margin = process.argv[2] === 'margin';
if (process.argv[2] && !margin) throw Error('Chọn margin hoặc để trống.');
const folder = margin ? 'runs/v16/live/' : 'runs/v15/live/';
const clips = references();
for (const group of ['later2', 'later3'])
  for (const clip of additional(group).clips) {
    if (clip.camera === 2 && clip.activity === 5)
      clips[clip.id] = referenceIndices(clip.interval, 3).map((i) => ({ i }));
  }
assert.equal(Object.keys(clips).length, 16);
let runs = 0,
  frames = 0,
  changes = 0;
const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
for (const mark of [0, 1, 2]) {
  await masked(mark, true, clips, true, margin);
  for (const [id, refs] of Object.entries(clips)) {
    if (refs[mark].i < 5) continue;
    const base = read(
        margin ? 'runs/v15/live/' + id + '-' + mark + '.json' : maskFile(id, mark, true),
      ),
      next = read(folder + id + '-' + mark + '.json');
    assert.equal(next.id, base.id);
    assert.equal(next.i, base.i);
    assert.equal(next.rows.length, base.rows.length);
    runs++;
    for (const [i, { tracked, hints }] of next.rows.entries()) {
      const old = base.rows[i];
      assert.deepEqual(tracked.visible, old.tracked.visible);
      assert.equal(tracked.primary, old.tracked.primary);
      assert.deepEqual(hints, old.hints);
      if (margin) {
        const signature = (events) =>
          events.filter((e) => e.kind === 'fall').map((e) => [e.person, e.mode, e.at]);
        assert.deepEqual(signature(tracked.events), signature(old.tracked.events));
        if (tracked.walkHeld != null || tracked.events.some((e) => e.companion)) changes++;
      } else if (tracked.events.some((e) => e.mode === 'axisReturn')) changes++;
      frames++;
    }
  }
}
assert.equal(runs, 46);
console.log({ runs, frames, changes });
