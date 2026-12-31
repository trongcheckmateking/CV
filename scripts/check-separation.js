// Synthetic measured poses, not estimates of accuracy on real videos.
import assert from 'node:assert/strict';
import { PeopleMonitor } from '../src/core/people.js';
import { RecoveryRule } from '../src/core/relink.js';
import { BorderRule } from '../src/core/border.js';
import { AxisReturn } from '../src/core/axis-return.js';
import { SeatRule } from '../src/core/seat.js';
import { ReviewFlags } from '../src/core/review-flags.js';
import { SeparateAlerts } from '../src/core/separate.js';
import { WalkRule } from '../src/core/walk.js';

function pose(x, y, up) {
  const dy = 0.07 * up,
    dx = 0.07 * Math.sqrt(1 - up * up);
  return {
    x,
    y,
    up,
    length: 0.14,
    hip: { x: x + dx, y: y + dy },
    shoulder: { x: x - dx, y: y - dy },
    knee: { x, y: y + 0.17 * up },
    ankle: { x, y: y + 0.3 * up },
  };
}
export function trial(rate, reverse, offset, mirror = false) {
  const people = new PeopleMonitor(),
    recovery = new RecoveryRule(),
    border = new BorderRule(),
    axis = new AxisReturn(),
    scene = new SeatRule(),
    review = new ReviewFlags(),
    separate = new SeparateAlerts(),
    walk = new WalkRule(1);
  const before = [],
    after = [];
  const n = Math.ceil(rate / 2) + Math.ceil(0.6 * rate);
  const x = mirror ? 0.8 : 0.2;
  for (let i = 0; i <= n + rate; i++) {
    const t = i / rate,
      end = i === n + rate;
    const a = i < Math.ceil(rate / 2) ? pose(x, 0.35, 1) : pose(x, 0.51, 0.12);
    // The second subject is first seen low, then rolls backwards. There
    // is no standing reference for the per-person tilt detector.
    const inverted = offset !== null && i >= n + offset - 1;
    const b = pose(1 - x, 0.65, inverted ? -1 : 1);
    const bodies = reverse && i % 2 ? [b, a] : [a, b];
    const motion = inverted ? { x: b.x, y: b.y, share: 0.06 } : null;
    const events = scene.step(t, { body: b, motion, events: [] });
    const frame = { bodies, events, selected: b, motion };
    const raw = people.step(t, frame, end);
    const base = axis.step(t, border.step(t, recovery.step(t, raw, frame, end), motion), motion);
    const annotated = { ...base, events: review.step(t, base, b) };
    const current = walk.step(t, separate.step(t, annotated, frame), end, bodies);
    for (const [step, out] of [
      [annotated, before],
      [current, after],
    ]) {
      for (const e of step.events.filter((e) => e.kind === 'fall' && e.repeatOf == null)) {
        const found = step.visible.find((v) => v.id === e.person);
        out.push([t, e.mode, found?.body.x ?? b.x]);
      }
    }
  }
  return { before, after, n, x };
}
export function checkSeparation() {
  const sums = {};
  for (const rate of [3, 5, 8])
    for (const reverse of [false, true])
      for (const mirror of [false, true])
        for (const offset of [0, -1, 1, null]) {
          const { before, after, n, x } = trial(rate, reverse, offset, mirror);
          const key = offset === null ? 'single' : offset ? 'staggered' : 'together';
          const expected = [[n / rate, 'tilt', x]];
          if (offset !== null) expected.push([(n + offset) / rate, 'backward', 1 - x]);
          expected.sort((a, b) => a[0] - b[0]);
          const result = (sums[key] ??= { runs: 0, before: 0, after: 0 });
          result.runs++;
          for (const [name, out] of [
            ['before', before],
            ['after', after],
          ]) {
            if (JSON.stringify(out) === JSON.stringify(expected)) result[name]++;
          }
          assert.deepEqual(
            after,
            expected,
            JSON.stringify({ rate, reverse, mirror, offset, before, after, expected }),
          );
        }
  return sums;
}
if (import.meta.main) console.log(checkSeparation());
