// A controlled loss of pose measurements. Never replace pixels or motion.
import { readFileSync } from 'node:fs';
import { PeopleMonitor } from '../src/core/people.js';
import { RelinkRule } from '../src/core/relink.js';

const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
export const inside = (b, [l, t, r, d]) =>
  b.x * 224 >= l && b.x * 224 <= r && b.y * 224 >= t && b.y * 224 <= d;
export function outcome(pass, previous, target) {
  const old = pass.visible.find((v) => v.id === previous);
  if (old && inside(old.body, target.other)) return 'switched';
  const matches = pass.visible.filter((v) => inside(v.body, target.actor));
  if (matches.length !== 1) return 'missing';
  return matches[0].id === previous ? 'same' : 'changed';
}
export function challenge(rows, boxes, target, k) {
  const start = target.i - k - 1;
  if (start < 0) return 'early';
  const base = new PeopleMonitor(),
    relink = new RelinkRule();
  let previous,
    stable,
    removed = 0;
  for (let i = 0; i <= target.i; i++) {
    const r = rows[i],
      box = boxes[i];
    if (box.i !== i) throw Error('Sai mốc đánh dấu.');
    const all = r.local ? [...r.bodies, r.local] : r.bodies;
    const hide = i > start && i < target.i;
    const bodies = hide ? all.filter((b) => !inside(b, box.actor)) : all;
    removed += all.length - bodies.length;
    const frame = { ...r, events: [], bodies };
    const a = base.step(i / 5, frame),
      b = relink.step(i / 5, a, r.motion);
    if (i === start) {
      const hits = a.visible.filter((v) => inside(v.body, box.actor));
      if (hits.length !== 1 || a.ambiguous) return 'noStart';
      previous = hits[0].id;
      stable = b.visible.find((v) => v.body === hits[0].body).id;
    }
    if (i === target.i) {
      if (!removed) return 'empty';
      if (!all.some((p) => inside(p, target.actor))) return 'noEnd';
      return [outcome(a, previous, target), outcome(b, stable, target)];
    }
  }
}
const counts = () => ({ same: 0, changed: 0, missing: 0, switched: 0 });
export function audit() {
  const targets = read('runs/v12/ref2.json'),
    boxes = read('runs/v13/boxes.json');
  if (Object.keys(targets).length !== 12) throw Error('Cần 12 video.');
  const stats = {};
  for (let k = 1; k <= 4; k++) {
    const q = (stats[k] = {
      early: 0,
      noStart: 0,
      empty: 0,
      noEnd: 0,
      eligible: 0,
      baseline: counts(),
      current: counts(),
    });
    for (const [id, refs] of Object.entries(targets)) {
      const data = read('runs/v12/direct/' + id + '.json');
      if (data.id !== id || refs.length !== 3) throw Error('Sai video hoặc mốc.');
      for (const ref of refs) {
        const result = challenge(data.rows, boxes[id], ref, k);
        if (typeof result === 'string') q[result]++;
        else {
          q.eligible++;
          q.baseline[result[0]]++;
          q.current[result[1]]++;
        }
      }
    }
  }
  return stats;
}
if (import.meta.main) console.log(JSON.stringify(audit()));
