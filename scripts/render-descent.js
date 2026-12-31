import { readFileSync, writeFileSync } from 'node:fs';
import { results } from './report-descent.js';

// Export counts and event times only. A single action has two linked views.
const cache = new Map();
function aggregate(keys, pairs) {
  const sets = keys.map((k) => {
    if (!cache.has(k)) cache.set(k, results(k));
    return cache.get(k);
  });
  if (sets.reduce((n, d) => n + d.count, 0) !== pairs * 2) throw Error('Không đủ cặp ' + keys);
  return ['baseline', 'timing', 'current'].map((k) =>
    [1, 2].map((c) => {
      const id = '5-c' + c;
      const sum = (key, activity) =>
        sets.reduce((n, d) => {
          const item = activity ? d[k].activities[id + '-a' + activity] : d[k].groups[id];
          return n + (item?.[key] ?? 0);
        }, 0);
      const score = (a) =>
        ['strict', 'timed', 'tp'].map((m) => sum(m, a)).concat(sum('tp', a) + sum('fn', a));
      return {
        falls: score(),
        back: score(3),
        chair: score(5),
        daily: [sum('fp'), sum('tn') + sum('fp')],
        extra: sum('extra'),
      };
    }),
  );
}
const sets = [
  aggregate(['other', 'later2', 'later3'], 36),
  aggregate(['third'], 23),
  aggregate(['other'], 24),
  aggregate(['later2'], 6),
  aggregate(['later3'], 6),
  aggregate(['t2'], 36),
  aggregate(['t3'], 35),
  aggregate(['prior', 'new', 'unseen'], 134),
];
const cases = ['other', 'later2', 'later3'].map((k) => {
  const changes = cache.get(k).changes;
  if (changes.length !== 1 || !changes[0].fall) throw Error('Khác mẫu phát triển.');
  const q = changes[0];
  return [
    q.interval.start,
    q.interval.end,
    ...['baseline', 'timing', 'current'].map((m) => q[m].alerts[0] ?? null),
  ];
});
const file = readFileSync(new URL('./descent-template.html', import.meta.url), 'utf8');
writeFileSync(
  'dist/SafeVision-0.15-results.html',
  file.replace(/['"]__COUNTS__['"]/, JSON.stringify({ sets, cases })),
);
