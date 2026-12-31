import { readFileSync, writeFileSync } from 'node:fs';
import { results } from './report-border.js';
import { audit } from './audit-continuity.js';

// Only aggregate counts reach the offline HTML. Each camera represents
// the same actions, so keep the two denominators separate.
function group(keys, size) {
  const sets = keys.map(results);
  if (sets.reduce((n, s) => n + s.count, 0) !== 2 * size) throw Error('Thiếu cặp video ' + keys);
  return ['baseline', 'current'].map((key) =>
    [1, 2].map((camera) => {
      const id = '5-c' + camera;
      const sum = (name, activity) =>
        sets.reduce((n, s) => {
          const a = activity ? s[key].activities[id + '-a' + activity] : s[key].groups[id];
          return n + (a?.[name] ?? 0);
        }, 0);
      const falls = (activity) =>
        ['strict', 'timed', 'tp']
          .map((m) => sum(m, activity))
          .concat(sum('tp', activity) + sum('fn', activity));
      const negative = (activity) => [
        sum('fp', activity),
        sum('fp', activity) + sum('tn', activity),
      ];
      return {
        falls: falls(),
        seat: falls(5),
        pickup: negative(9),
        daily: negative(),
        extra: sum('extra'),
      };
    }),
  );
}
const sets = [
  group(['t3'], 35),
  group(['t2'], 36),
  group(['prior', 'new', 'unseen'], 134),
  group(['other'], 24),
  group(['later2'], 6),
  group(['later3'], 6),
];
const { marks } = await audit(true);
const html = readFileSync(new URL('border-template.html', import.meta.url), 'utf8');
writeFileSync(
  'dist/SafeVision-0.14-results.html',
  html.replace(/['"]__COUNTS__['"]/, JSON.stringify({ sets, marks })),
);
