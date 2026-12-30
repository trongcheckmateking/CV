// Publish only aggregate counts. Keep the separate cohorts and timing rules visible.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pairedCounts } from './render-stability.js';
import { evaluateSeat } from './report-seat.js';
const cohorts = [
  ['prior', [2, 3, 4, 5], 19, 24],
  ['new', [6, 7, 8, 9], 17, 19],
  ['unseen', [13, 14, 15, 16, 17], 25, 30],
];
export function seatCounts(read = evaluateSeat) {
  const keys = ['current', 'baseline'];
  const compact = (x) => {
    const { tp, fn, strict, timed } = x;
    if (
      ![tp, fn, strict, timed].every((n) => Number.isSafeInteger(n) && n >= 0) ||
      strict > timed ||
      timed > tp ||
      tp + fn < 1
    )
      throw Error('Sai nhóm thời gian.');
    return { tp, positive: tp + fn, strict, timed, annotated: tp + fn };
  };
  const groups = cohorts.map(([name, people, falls, daily]) => {
    const set = read(name);
    if (set.set !== name) throw Error('Sai nhóm người.');
    const counts = pairedCounts(set, people, falls, daily);
    counts.forEach((pair, v) =>
      pair.cameras.forEach((camera, c) => {
        camera.short = compact(set[keys[v]].short['5-c' + (c + 1)]);
      }),
    );
    return { counts, people };
  });
  const fast = read('double');
  const double = keys.map((k) =>
    [1, 2].map((c) => {
      const result = compact(fast[k].groups['5-c' + c]);
      const { fp, tn } = fast[k].groups['5-c' + c];
      if (result.positive !== 4 || !Number.isSafeInteger(fp) || fp < 0 || fp > 4 || fp + tn !== 4)
        throw Error('Sai nhóm phát nhanh.');
      return { ...result, fp };
    }),
  );
  const fitness = [
    ['exercise', 4],
    ['fitness', 5],
    ['squat', 10],
  ].map(([name, n]) => {
    const set = read(name);
    return keys.map((k) => {
      const { fp, tn } = set[k].groups['5-squat'];
      if (!Number.isSafeInteger(fp) || fp < 0 || fp > n || fp + tn !== n)
        throw Error('Sai nhóm thể dục.');
      return fp + '/' + n;
    });
  });
  return { groups, double, fitness };
}
if (import.meta.main) {
  const template = readFileSync(new URL('./stability-template.html', import.meta.url), 'utf8');
  const path = 'dist/SafeVision-0.11-results.html';
  mkdirSync('dist', { recursive: true });
  writeFileSync(path, template.replace('/* SEAT */ null', JSON.stringify(seatCounts())));
  console.log(path);
}
