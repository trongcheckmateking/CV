import { existsSync, readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { known, records } from './descent-study.js';
import { pairInputs } from './paired-upfall.js';
import { encodeFrames } from './prepare-upfall.js';
import { withApp } from './browser.js';
import { Watch, descentThreshold } from '../src/core/watch.js';
import { DescentWindow } from '../src/core/descent-window.js';

export const hit = (l, t) => !!l.fall && t >= l.interval.start && t <= l.interval.end;
export function archive(part) {
  const clips = new Map();
  for (const group of [...known, 'third', 'margin'])
    records(group, (l, rows) => {
      if (!/^up-s\d+-a\d+-c[12](-t[23])?$/.test(l.id) || clips.has(l.id)) return;
      if (part !== (l.subject >= 15 ? 'test' : l.subject >= 2 && l.subject <= 9 ? 'train' : 'dev'))
        return;
      if (rows.length !== 50 || l.rate !== 5 || !l.subject) throw Error(l.id);
      clips.set(l.id, { ...l, rows });
    });
  return [...clips.values()];
}
export function metrics(clips, key) {
  let tp = 0,
    fp = 0,
    fn = 0,
    negative = 0;
  const delays = [];
  for (const c of clips) {
    const alarms = c[key],
      first = alarms.find((t) => hit(c, t));
    if (first != null) {
      tp++;
      delays.push(first - c.interval.start);
    } else if (c.fall) fn++;
    else if (alarms.length) negative++;
    fp += alarms.length - Number(first != null);
  }
  return {
    n: clips.length,
    tp,
    fn,
    fp,
    negative,
    precision: tp / Math.max(1, tp + fp),
    recall: tp / Math.max(1, tp + fn),
    f1: (2 * tp) / Math.max(1, 2 * tp + fp + fn),
    p95: delays.sort((a, b) => a - b)[Math.ceil(0.95 * tp) - 1],
  };
}
function report(clips) {
  for (const camera of [0, 1, 2]) {
    const rows = clips.filter((c) => !camera || c.camera === camera);
    const hits = (c, k) => c[k].some((t) => hit(c, t));
    console.log(
      JSON.stringify({
        camera,
        rc1: metrics(rows, 'rc1'),
        rc2: metrics(rows, 'rc2'),
        gained: rows.filter((c) => !hits(c, 'rc1') && hits(c, 'rc2')).length,
        lost: rows.filter((c) => hits(c, 'rc1') && !hits(c, 'rc2')).length,
      }),
    );
  }
}
export function replay(clips, threshold) {
  return clips.map((c) => {
    function detect(aux) {
      const w = new Watch({ aspect: 1, threshold, enhanced: false });
      return c.rows.flatMap((r, i) =>
        w
          .step(i / 5, r.bodies, [], aux ? r : undefined)
          .events.filter((e) => e.kind === 'fall')
          .map((e) => e.at),
      );
    }
    return { ...c, rc1: detect(false), rc2: detect(true) };
  });
}
const [mode, ...args] = process.argv.slice(2);
if (import.meta.main && mode === 'train') {
  for (const c of archive('train')) {
    const window = new DescentWindow();
    c.rows.forEach((r, i) => {
      const x = window.push(i / 5, r);
      if (x) console.log(JSON.stringify({ subject: c.subject, x, hit: hit(c, i / 5) }));
    });
  }
}
if (import.meta.main && mode === 'dev') {
  const clips = archive('dev');
  for (let i = 80; i <= 99; i++) {
    const rows = replay(clips, i / 100);
    console.log(i, JSON.stringify(metrics(rows, 'rc2')));
  }
  report(replay(clips, descentThreshold));
}
if (import.meta.main && mode === 'test') report(replay(archive('test'), descentThreshold));

export function fresh() {
  const clips = [];
  for (const subject of [15, 16, 17])
    for (const activity of [1, 2, 4, 7, 11])
      for (const trial of [2, 3]) {
        try {
          const pair = pairInputs(subject, activity, trial);
          if (pair.some((c) => (c.fall && !c.interval) || !c.files.every((f) => existsSync(f))))
            throw Error('Thiếu nhãn hoặc ảnh');
          clips.push(...pair);
        } catch (error) {
          console.error('Loại cặp', subject, activity, trial, error.message);
        }
      }
  return clips;
}
// A clean checkout can use the published manifest without the archived
// pose traces. Read the labels only. Predictions never enter the browser.
function studyInputs(set) {
  if (!['fresh', 'pixels'].includes(set)) throw Error('Chọn fresh hoặc pixels.');
  const file = 'reports/RC2-UP-Fall.csv';
  if (!existsSync(file)) return set === 'fresh' ? fresh() : archive('test');
  const list = readFileSync(file, 'utf8')
    .trim()
    .split(/\r?\n/)
    .filter((s) => s.startsWith(set + ','));
  return list.map((line) => {
    const [, id, cam, fall, start, end] = line.split(',');
    const m = /^up-s(15|16|17)-a(\d+)-c([12])(?:-t([23]))?$/.exec(id);
    if (!m || m[3] !== cam) throw Error('Mã mẫu không hợp lệ.');
    return {
      id,
      subject: +m[1],
      activity: +m[2],
      trial: +(m[4] || 1),
      camera: +cam,
      fall: !!+fall,
      interval: +fall ? { start: +start, end: +end } : null,
    };
  });
}
if (import.meta.main && mode === 'prepare') {
  if (!args.length) for (const c of fresh()) encodeFrames(c.files, c.id);
  else
    for (const c of studyInputs(args[0])) {
      const raw = pairInputs(c.subject, c.activity, c.trial)[c.camera - 1];
      if (c.id !== raw.id || JSON.stringify(raw.interval) !== JSON.stringify(c.interval))
        throw Error('Nhãn đã thay đổi ' + c.id);
      encodeFrames(raw.files, c.id);
    }
}

if (import.meta.main && (mode === 'fresh' || mode === 'pixels')) {
  const [part = 1, total = 1] = args.map(Number);
  if (!Number.isInteger(total) || !Number.isInteger(part) || part < 1 || part > total)
    throw Error('Sai phần');
  const clips = studyInputs(mode);
  const { outputFiles } = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `
  import {createWatch} from './src/browser/watch.js';
  import {Watch} from './src/core/watch.js';
  import {seekStable} from './src/browser/video.js';
  export async function run(){
    const v=document.getElementById('movie'),base=new Watch({aspect:v.videoWidth/v.videoHeight,enhanced:false});
    if(v.duration!==10)throw Error('Cần video 10 giây');
    const rc1=[],rc2=[];
    const collect=(row,out)=>{for(const e of row.events)if(e.kind==='fall')out.push(e.at)};
    const step=await createWatch(v.videoWidth,v.videoHeight,{profile:'sequence',enhanced:false,inspect:(t,bodies)=>collect(base.step(t,bodies),rc1)});
    for(let i=0;i<50;i++){
      await seekStable(v,i/5);
      collect(await step(v,i/5),rc2);
    }
    return {rc1,rc2};
  }`,
    },
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'Study',
  });
  await withApp(async ({ page, load }) => {
    await page.addScriptTag({ content: outputFiles[0].text });
    for (const [index, { id, fall, camera, interval }] of clips.entries()) {
      if (index % total !== part - 1) continue;
      await load('data/external/' + id + '.mp4');
      const result = await page.evaluate(() => window.Study.run());
      console.log(JSON.stringify({ id, fall, camera, interval, ...result }));
    }
  });
}
if (import.meta.main && mode === 'report') {
  const [set, ...files] = args;
  const expected = studyInputs(set);
  const results = files.flatMap((f) =>
    readFileSync(f, 'utf8')
      .split('\n')
      .filter((l) => l.startsWith('{'))
      .map((l) => JSON.parse(l)),
  );
  if (
    !expected.length ||
    expected.length !== results.length ||
    expected.some((c) => !results.some((r) => r.id === c.id))
  )
    throw Error('Thiếu kết quả hoặc trùng mẫu.');
  report(
    expected.map((c) => {
      const { rc1, rc2 } = results.find((r) => r.id === c.id);
      return { ...c, rc1, rc2 };
    }),
  );
}
