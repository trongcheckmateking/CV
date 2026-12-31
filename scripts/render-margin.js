import { readFileSync, writeFileSync } from 'node:fs';
import { results, variants } from './report-margin.js';
import { checkSeparation } from './check-separation.js';

// Public board receives aggregate counts only. The old, heterogeneous
// regression set is not combined with the paired UP-Fall trials.
const cache = new Map();
function aggregate(names, pairs) {
  const sets = names.map((name) => {
    if (!cache.has(name)) cache.set(name, results(name));
    return cache.get(name);
  });
  if (sets.reduce((n, g) => n + g.count, 0) !== pairs * 2) throw Error('Thiếu cặp trong ' + names);
  return variants.map((v) =>
    [1, 2].map((c) => {
      const id = '5-c' + c;
      const sum = (k, a) =>
        sets.reduce(
          (n, g) => n + ((a ? g[v].activities[id + '-a' + a] : g[v].groups[id])?.[k] ?? 0),
          0,
        );
      const negative = (a) => [sum('fp', a), sum('fp', a) + sum('tn', a)];
      return {
        falls: [sum('strict'), sum('timed'), sum('tp'), sum('tp') + sum('fn')],
        daily: negative(),
        walk: negative(6),
        pickup: negative(9),
        extra: sum('extra'),
      };
    }),
  );
}
const first = ['prior', 'new', 'unseen'],
  more = ['other', 'later2', 'later3'];
const sets = [
  aggregate([...first, 't2', 't3', ...more, 'third'], 264),
  aggregate(['margin'], 18),
  aggregate(first, 134),
  aggregate(['other'], 24),
  aggregate(['third'], 23),
  aggregate(more, 36),
  aggregate(['t2'], 36),
  aggregate(['t3'], 35),
];
const simulation = checkSeparation();
const template = readFileSync(new URL('margin-template.html', import.meta.url), 'utf8');
writeFileSync(
  'dist/SafeVision-0.16-results.html',
  template.replace(/['"]__COUNTS__['"]/, JSON.stringify({ sets, simulation })),
);
