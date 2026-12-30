// Offline comparison. Keep both subject groups separate and never embed trajectories.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { evaluate } from './report-knee.js';
import { pairedCounts } from './render-stability.js';

export function sheetCounts({ prior, fresh, exercise, rates }) {
  if (
    prior.set !== 'prior' ||
    prior.missing.length ||
    fresh.set !== 'new' ||
    fresh.missing.join(',') !== 's6-a9,s7-a1,s7-a4,s7-a5,s7-a6,s7-a7,s7-a8,s8-a9'
  )
    throw Error('Danh sách cặp không khớp đợt 0.10.');
  if (exercise.set !== 'exercise' || rates.set !== 'rates') throw Error('Sai tập ngồi xổm.');
  return {
    groups: [pairedCounts(prior, [2, 3, 4, 5], 19, 24), pairedCounts(fresh, [6, 7, 8, 9], 17, 19)],
    exercise: ['baseline', 'current'].map((key) =>
      [3, 5, 8].map((rate) => {
        const { fp, tn } = (rate === 5 ? exercise : rates)[key].groups[rate + '-squat'];
        if (!Number.isInteger(fp) || fp < 0 || fp > 4 || tn + fp !== 4)
          throw Error('Sai số cảnh thể dục.');
        return fp;
      }),
    ),
  };
}
if (import.meta.main) {
  const data = sheetCounts({
    prior: evaluate('prior'),
    fresh: evaluate('new'),
    exercise: evaluate('exercise'),
    rates: evaluate('rates'),
  });
  const template = readFileSync(new URL('./stability-template.html', import.meta.url), 'utf8');
  const path = 'dist/SafeVision-0.10-results.html';
  mkdirSync('dist', { recursive: true });
  writeFileSync(path, template.replace('/* KNEE */ null', JSON.stringify(data)));
  console.log(path);
}
