// Post hoc diagnostics only. A visible torso can belong to a different person.
// No coordinates, poses or raw video are emitted.
import { readFileSync } from 'node:fs';
import { jobs, pathOf } from './knee-samples.js';
import { replayKnee, validate } from './report-knee.js';

export function coverage({ interval, rows, rate }) {
  if (!interval) return null;
  const { start, end } = interval;
  const selected = rows.filter((_, i) => i / rate >= start && i / rate <= end);
  return {
    samples: selected.length,
    torso: selected.filter((r) => r.body).length,
    knees: selected.filter((r) => r.body?.knee).length,
    resets: selected.filter((r) => r.reset).length,
    multiple: selected.filter((r) => r.candidates > 1).length,
  };
}
export function audit() {
  const out = [];
  for (const set of ['prior', 'new']) {
    for (const job of jobs(set).filter((j) => j.activity === 2)) {
      const data = JSON.parse(readFileSync(pathOf(set, job), 'utf8'));
      validate(set, job, data);
      for (const r of data)
        out.push({
          set,
          id: r.id,
          coverage: coverage(r),
          baseline: replayKnee(r, null).alerts,
          current: replayKnee(r, {}).alerts,
        });
    }
  }
  return out;
}

if (import.meta.main) console.log(JSON.stringify(audit()));
