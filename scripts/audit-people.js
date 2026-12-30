// The boxes are manual annotations, read only after inference. No tracking data is exported.
import { readFileSync } from 'node:fs';
import { study, studyJobs } from './people-study.js';

function validBox(b) {
  return (
    Array.isArray(b) &&
    b.length === 4 &&
    b.every((x) => Number.isFinite(x) && x >= 0 && x <= 224) &&
    b[0] < b[2] &&
    b[1] < b[3]
  );
}

export function locate(points, { actor, other }) {
  if (!validBox(actor) || !validBox(other)) throw Error('Sai vùng tham chiếu.');
  const inside = ([l, t, r, b]) =>
    points.some((p) => p && l <= 224 * p.x && 224 * p.x <= r && t <= 224 * p.y && 224 * p.y <= b);
  if (!points.some(Boolean)) return 'missing';
  if (inside(actor)) return 'actor';
  return inside(other) ? 'other' : 'unknown';
}

export function referenceIndices({ start, end }, trial) {
  if (trial === 1)
    return Array.from({ length: 50 }, (_, i) => i).filter((i) => start <= i / 5 && i / 5 <= end);
  return [0.2, 0.5, 0.8].map((w) => Math.round(5 * (start + w * (end - start))));
}

export function auditPeople(trial) {
  const ref = JSON.parse(readFileSync('runs/v12/ref' + (trial === 1 ? '' : '2') + '.json', 'utf8'));
  const subjects =
    trial === 1
      ? [4, 6, 14, 17]
      : studyJobs(2)
          .filter((x) => x.activity === 5)
          .map((x) => x.subject);
  const expected = new Set(subjects.map((s) => 'up-s' + s + '-a5-c2' + (trial === 1 ? '' : '-t2')));
  if (Object.keys(ref).length !== expected.size) throw Error('Sai số video.');
  const counter = () => ({ actor: 0, other: 0, missing: 0, unknown: 0 });
  const out = {
    clips: expected.size,
    frames: 0,
    baseline: counter(),
    primary: counter(),
    any: counter(),
    atAlert: counter(),
  };
  study(trial, ({ id, interval }, i, selected, tracked) => {
    if (!Object.hasOwn(ref, id)) return;
    if (i === 0) {
      const indices = referenceIndices(interval, trial);
      if (
        !expected.delete(id) ||
        !indices.length ||
        new Set(indices).size !== indices.length ||
        JSON.stringify(ref[id].map((r) => r.i)) !== JSON.stringify(indices)
      )
        throw Error('Sai mốc đánh dấu ' + id);
    }
    const box = ref[id].find((r) => r.i === i);
    if (!box) return;
    out.frames++;
    const byId = (n) => tracked.visible.find((p) => p.id === n)?.body;
    out.baseline[locate([selected], box)]++;
    out.primary[locate([byId(tracked.primary)], box)]++;
    out.any[
      locate(
        tracked.visible.map((p) => p.body),
        box,
      )
    ]++;
    for (const e of tracked.events)
      if (e.kind === 'fall' && e.person != null) out.atAlert[locate([byId(e.person)], box)]++;
  });
  if (expected.size) throw Error('Thiếu video có vùng đánh dấu.');
  return out;
}
if (import.meta.main) console.log(JSON.stringify(auditPeople(Number(process.argv[2]))));
