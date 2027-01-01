import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { Watch } from '../src/core/watch.js';
import { archive, hit, metrics } from './rc2-study.js';

const read = (f) => readFileSync(f, 'utf8').trim();
export function samples(group, partial = false) {
  if (group === 'dev' || group === 'test') return archive(group);
  const room = ['home', 'coffee'].includes(group);
  const folder = room || ['boost', 'dark'].includes(group) ? group : 'normal';
  const targets = room
    ? Array.from({ length: group === 'home' ? 8 : 20 }, (_, j) => {
        const i = j + 1,
          id = group + '-' + i;
        const root = group === 'home' ? 'Home_01' : 'Coffee_room_01';
        const [first, last] = read(
          'data/le2i/' + root + '/' + root + '/Annotation_files/video (' + i + ').txt',
        )
          .split(/\r?\n/)
          .map(Number);
        const [a, b, n] = execFileSync(
          'ffprobe',
          [
            '-v',
            'error',
            '-show_entries',
            'stream=avg_frame_rate,nb_frames',
            '-of',
            'csv=p=0',
            'data/le2i/' + id + '.mp4',
          ],
          { encoding: 'utf8' },
        )
          .trim()
          .split(/[\/,]/)
          .map(Number);
        if (!(first >= 1 && last >= first && last <= n && a > 0 && b > 0)) throw Error(id);
        return {
          id,
          fall: true,
          interval: { start: ((first - 1) * b) / a, end: ((last - 1) * b) / a },
          count: Math.ceil(((n * b) / a) * 5 - 1e-6),
        };
      })
    : read('reports/RC2-UP-Fall.csv')
        .split('\n')
        .slice(1)
        .map((r) => r.split(','))
        .filter((r) => r[0] === (group === 'pixels' ? group : 'fresh'))
        .map(([, id, cam, fall, s, e, , reference]) => ({
          id,
          camera: +cam,
          fall: fall === '1',
          interval: { start: +s, end: +e },
          count: 50,
          reference,
        }));
  return targets.flatMap((c) => {
    const file = 'runs/rc3/' + folder + '/' + c.id + '.json';
    if (partial && !existsSync(file)) return [];
    const rows = JSON.parse(read(file));
    if (rows.length !== c.count) throw Error('Thiếu mẫu ' + c.id);
    for (const r of rows) for (const b of r.bodies) if (b.color) b.color = Object.values(b.color);
    return [{ ...c, rows, aspect: room ? 4 / 3 : 1 }];
  });
}
export function evaluate(c, enhanced, mask = false) {
  const w = new Watch({ aspect: c.aspect ?? 1, enhanced });
  const offset = Math.ceil(c.interval?.start * 5);
  return c.rows.flatMap((r, i) => {
    const hide = mask && c.fall && i >= offset && i < offset + 3;
    return w
      .step(i / 5, hide ? [] : r.bodies, [], r)
      .events.filter((e) => e.kind === 'fall')
      .map((e) => e.at);
  });
}
const contains = (c, k) => c[k].some((t) => hit(c, t));
export function compare(group, samples, mask = false) {
  const clips = samples.map((c) => {
    const rc2 = evaluate(c, false, mask),
      rc3 = evaluate(c, true, mask);
    if (!mask && ['fresh', 'pixels'].includes(group) && rc2.join(' ') !== c.reference)
      throw Error('RC2 mismatch ' + c.id + ' ' + rc2 + ' vs ' + c.reference);
    return { ...c, rc2, rc3 };
  });
  const summary = {};
  for (const k of ['rc2', 'rc3']) {
    const m = metrics(clips, k);
    summary[k] = [
      m.n,
      m.tp,
      m.fn,
      m.fp,
      m.negative,
      +m.p95?.toFixed(3),
      clips.filter((c) => c.fall && c[k].length).length,
    ];
  }
  console.log(
    group,
    JSON.stringify(summary),
    'gained',
    clips.filter((c) => contains(c, 'rc3') && !contains(c, 'rc2')).length,
    'lost',
    clips.filter((c) => contains(c, 'rc2') && !contains(c, 'rc3')).length,
  );
  return clips.map((c) =>
    [
      group,
      c.id,
      c.camera ?? '',
      +c.fall,
      c.fall ? c.interval.start : '',
      c.fall ? c.interval.end : '',
      c.rc2.join(' '),
      c.rc3.join(' '),
    ].join(','),
  );
}
if (import.meta.main) {
  const table = ['set,clip,camera,fall,start_s,end_s,RC2_alerts_s,RC3_alerts_s'];
  const args = process.argv.slice(2);
  for (const group of args.filter((a) => !a.startsWith('--'))) {
    const rows = samples(group, args.includes('--partial'));
    table.push(...compare(group, rows));
    if (['fresh', 'pixels'].includes(group)) table.push(...compare(group + '-gap', rows, true));
  }
  if (args.includes('--write') && !args.includes('--partial'))
    writeFileSync('runs/rc3/events.csv', table.join('\n') + '\n');
}
