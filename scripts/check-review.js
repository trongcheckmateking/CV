import { ReviewFlags } from '../src/core/review-flags.js';
import { records, known } from './descent-study.js';
import { evaluate } from './report-descent.js';

// Keep the post-hoc UI check outside the locked scoring tables.
for (const group of [...known, 'third']) {
  let alerts = 0,
    grouped = 0,
    warnings = 0;
  const clips = records(group, (label, rows, live) => {
    const review = new ReviewFlags();
    return evaluate(label, rows, live, (t, result, selected) => {
      const annotated = review.step(t, result, selected);
      for (const [i, e] of annotated.entries()) {
        if (e.kind !== 'fall') continue;
        alerts++;
        if (e.repeatOf != null) grouped++;
        else if (e.detail !== result.events[i].detail) warnings++;
        else continue;
        console.log(label.id, t, e.mode, e.repeatOf ?? 'warning');
      }
    });
  });
  console.log(group, clips.length, alerts, grouped, warnings);
}
