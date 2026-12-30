// Offline, aggregate-only companion to the 0.9 study. No per-clip traces or source frames.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { report } from './report-stability.js';

export function publicCounts(results) {
  if (results.set !== 'new' || results.missing.join(',') !== 's4-a1')
    throw Error('Bảng 0.9 yêu cầu đủ 43 cặp hợp lệ, chỉ thiếu S4 hoạt động 1.');
  return pairedCounts(results, [2, 3, 4, 5], 19, 24);
}

export function pairedCounts(results, people, positive, negative) {
  const slim = ({ tp, fn, fp, tn, timed, strict, miss }) => {
    const counts = [tp, fn, fp, tn, timed, strict, miss];
    if (
      !counts.every((n) => Number.isSafeInteger(n) && n >= 0) ||
      strict > timed ||
      timed > tp ||
      timed + miss > tp + fn
    )
      throw Error('Sai số đếm.');
    return { tp, positive: tp + fn, fp, negative: tn + fp, timed, strict, annotated: timed + miss };
  };
  return [results.current, results.baseline].map(({ groups, activities, subjects, joint }) => {
    const cameras = [1, 2].map((c) => {
      const key = '5-c' + c;
      const total = slim(groups[key]);
      if (
        total.positive !== positive ||
        total.negative !== negative ||
        total.annotated !== positive
      )
        throw Error('Mẫu số không khớp.');
      return {
        total,
        subjects: people.map((s) => slim(subjects[key + '-s' + s])),
        activities: Array.from({ length: 11 }, (_, i) => slim(activities[key + '-a' + (i + 1)])),
      };
    });
    const both = joint['5-fall'][3];
    if (
      !Number.isSafeInteger(both) ||
      both < cameras[0].total.tp + cameras[1].total.tp - positive ||
      both < 0 ||
      both > Math.min(...cameras.map((c) => c.total.tp))
    )
      throw Error('Sai số cặp.');
    return { cameras, both };
  });
}

if (import.meta.main) {
  const counts = publicCounts(report('new'));
  const template = readFileSync(new URL('./stability-template.html', import.meta.url), 'utf8');
  const path = 'dist/SafeVision-0.9-results.html';
  mkdirSync('dist', { recursive: true });
  writeFileSync(path, template.replace('/* COUNTS */ null', JSON.stringify(counts)));
  console.log(path);
}
