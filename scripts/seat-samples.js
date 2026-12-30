// Collect unlabeled observations with the frozen tracker, exactly as in 0.10.
// Metadata is attached outside the browser and only used by the scorer.
import { execFileSync } from 'node:child_process';
import { capture } from './knee-samples.js';
import { inputs } from './stability-study.js';

export function seatJobs(set) {
  if (set === 'unseen')
    return [13, 14, 15, 16, 17].flatMap((subject) =>
      Array.from({ length: 11 }, (_, i) => ({ subject, activity: i + 1 })),
    );
  if (set === 'fitness')
    return [0, 9, 10, 15, 16].map((index) => ({ id: 'squat-fit' + index, fall: false }));
  if (set === 'cadence' || set === 'double')
    return inputs('dev').filter(
      (x) => [11, 12].includes(x.subject) && [2, 5, 8, 9].includes(x.activity),
    );
  throw Error('Chọn unseen, cadence, double hoặc fitness.');
}
export const seatRates = (set) => (set === 'cadence' ? [3, 5, 8] : [5]);
export function speedUp(file, label, temp) {
  const path = temp + '/fast.mp4';
  // Retain the exact encoded frames. Only their presentation clock changes.
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-i',
    file,
    '-an',
    '-c:v',
    'copy',
    '-bsf:v',
    'setts=pts=PTS/2:dts=DTS/2:duration=DURATION/2',
    path,
  ]);
  if (label.interval)
    label.interval = { start: label.interval.start / 2, end: label.interval.end / 2 };
  return path;
}

if (import.meta.main) {
  const [set, part = '1', total = '1'] = process.argv.slice(2);
  const jobs = seatJobs(set),
    i = Number(part),
    n = Number(total);
  if (!Number.isInteger(i) || !Number.isInteger(n) || i < 1 || i > n || n > jobs.length)
    throw Error('Sai phần chạy.');
  await capture(
    set,
    jobs.filter((_, k) => k % n === i - 1),
    {
      dir: 'runs/v11/' + set,
      rates: seatRates(set),
      encode: set === 'unseen',
      transform: set === 'double' ? speedUp : undefined,
      seconds: set === 'double' ? 5 : 10,
    },
  );
}
