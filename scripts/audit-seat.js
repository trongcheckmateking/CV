// Post-hoc sampling sensitivity. Do not use this to choose a per-clip rate.
import { readFileSync } from 'node:fs';
import { regionAtSample } from './audit-pose-region.js';
import { capture, nameOf } from './knee-samples.js';
import { validate } from './report-knee.js';
import { replaySeat } from './report-seat.js';
import { summarize } from './report-stability.js';
const dir = 'runs/v11/sensitivity',
  rates = [3, 8];

export function auditJobs() {
  const chair = [2, 3, 4, 5, 6, 8, 9, 13, 14, 15, 16, 17].map((subject) => ({
    subject,
    activity: 5,
  }));
  const short = [
    [5, 1],
    [6, 4],
    [7, 2],
    [15, 1],
    [15, 4],
  ].map(([subject, activity]) => ({ subject, activity }));
  return [...chair, ...short];
}
export function auditSeat() {
  const data = [];
  for (const job of auditJobs()) {
    const name = nameOf(job);
    const runs = JSON.parse(readFileSync(dir + '/' + name + '.json', 'utf8'));
    validate('sensitivity', job, runs, rates);
    const s = job.subject;
    const original = s <= 5 ? 'v10/prior' : s <= 9 ? 'v10/new' : 'v11/unseen';
    const reference = JSON.parse(readFileSync('runs/' + original + '/' + name + '.json', 'utf8'));
    validate('sensitivity', job, reference, [5]);
    for (const r of [...runs, ...reference]) {
      const { interval, activity } = r;
      if (
        !interval ||
        JSON.stringify(interval) !== JSON.stringify(reference[0].interval) ||
        (activity !== 5 && interval.end - interval.start > 1)
      )
        throw Error('Sai khoảng nhãn.');
      const { rows, ...label } = r;
      data.push({ ...label, baseline: replaySeat(r, null), current: replaySeat(r, {}) });
    }
  }
  const results = {};
  for (const [key, filter] of Object.entries({
    chair: (r) => r.activity === 5,
    short: (r) => r.activity !== 5,
  })) {
    const set = data.filter(filter);
    results[key] = Object.fromEntries(
      ['baseline', 'current'].map((k) => [k, summarize(set, k).groups]),
    );
  }
  results.coverage = data
    .filter((r) => r.rate === 5 && r.camera === 2 && r.activity === 5)
    .map((r) => {
      const source = r.subject <= 5 ? 'v10/prior' : r.subject <= 9 ? 'v10/new' : 'v11/unseen';
      const trace = JSON.parse(
        readFileSync('runs/' + source + '/s' + r.subject + '-a5.json', 'utf8'),
      )[1];
      const rows = trace.rows.filter(
        (_, i) => i / r.rate >= r.interval.start && i / r.rate <= r.interval.end,
      );
      return {
        id: r.id,
        samples: rows.length,
        torso: rows.filter((x) => x.body).length,
        right: rows.filter((x) => regionAtSample(x.body, 1) === 'right').length,
        resets: rows.filter((x) => x.reset).length,
      };
    });
  results.cases = data.map((r) => ({
    id: r.id,
    rate: r.rate,
    before: r.baseline.alerts,
    after: r.current.alerts,
  }));
  return results;
}
if (import.meta.main) {
  const [mode, part = '1', total = '1'] = process.argv.slice(2);
  if (mode === 'report') console.log(JSON.stringify(auditSeat()));
  else {
    const i = Number(part),
      n = Number(total);
    if (
      mode !== 'capture' ||
      !Number.isInteger(i) ||
      !Number.isInteger(n) ||
      i < 1 ||
      i > n ||
      n > auditJobs().length
    )
      throw Error('Dùng capture [phần tổng] hoặc report.');
    await capture(
      'sensitivity',
      auditJobs().filter((_, k) => k % n === i - 1),
      { dir, rates },
    );
  }
}
