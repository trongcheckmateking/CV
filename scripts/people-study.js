// End-to-end runs on the original problem cases and later takes by the same people.
import { existsSync, readFileSync, mkdirSync } from 'node:fs';
import { build } from 'esbuild';
import { withApp } from './browser.js';
import { pairInputs } from './paired-upfall.js';
import { encodeFrames } from './prepare-upfall.js';
import { PeopleMonitor } from '../src/core/people.js';
import { maskJobs } from './audit-seat-mask.js';
import { source, save, folder, originals } from './people-samples.js';
import { configurations, evaluateClip, report } from './report-people.js';

const dir = 'runs/v12/';
export function studyJobs(trial) {
  const first = maskJobs();
  if (trial === 1) return first;
  if (![2, 3].includes(trial)) throw Error('Chọn lần quay 1, 2 hoặc 3.');
  return first.concat(first.filter((r) => r.activity === 5).map((r) => ({ ...r, activity: 9 })));
}
export function manifest(trial) {
  const clips = [],
    missing = [];
  for (const { subject, activity } of studyJobs(trial)) {
    try {
      const pair = pairInputs(subject, activity, trial);
      if (activity === 5 && !pair[0].interval) throw Error('Nhãn thiếu hoặc không liên tục.');
      if (pair.some((x) => x.files.some((f) => !existsSync(f)))) throw Error('Thiếu ảnh.');
      clips.push(...(trial === 1 ? [pair[1]] : pair));
    } catch (e) {
      if (trial === 1) throw e;
      missing.push({
        subject,
        activity,
        reason:
          e.code === 'ENOENT'
            ? 'Thiếu ' + (e.path.endsWith('/metadata.csv') ? 'metadata.csv' : 'dataset.csv')
            : e.message,
      });
    }
  }
  return { clips, missing };
}
const path = (id) => dir + 'direct/' + id + '.json';
export async function capture(clips) {
  const { outputFiles } = await build({
    stdin: {
      contents: `
 import {analyze} from './src/browser/analyze.js';
 export async function run(){
  const video=document.getElementById('movie');
  if(video.duration!==10||video.videoWidth!==224||video.videoHeight!==224)throw Error('Sai video.');
  const rows=[],live=[];
  const options={rate:5,usePose:true,useFocus:true,useZoom:true,useSecondary:true,reacquire:true,usePosture:true,useStability:true,useKnee:true,useSeat:true,usePeople:true,
    inspectPeople({tracked,...frame}){
      rows.push({...frame,together:tracked.visible.length>1,ambiguous:tracked.ambiguous});
    }};
  for await(const sample of analyze(video,options,()=>false)){
    live.push(...sample.events.filter(e=>e.kind==='fall').map(e=>[e.at,e.mode,e.person??null]));
  }
  if(rows.length!==50)throw Error('Thiếu mẫu.');
  return {rows,live};
 }`,
      resolveDir: process.cwd(),
    },
    write: false,
    bundle: true,
    format: 'iife',
    globalName: 'PeopleStudy',
  });
  mkdirSync(dir + 'direct', { recursive: true });
  await withApp(async ({ page, load }) => {
    await page.addScriptTag({ content: outputFiles[0].text });
    for (const { id, files } of clips) {
      if (existsSync(path(id))) continue;
      if (/-t[23]$/.test(id)) encodeFrames(files, id);
      await load(source(id));
      const data = await page.evaluate(() => window.PeopleStudy.run());
      save(path(id), { id, ...data });
      console.log(id);
    }
  });
}
export function directClip(label, data, inspect) {
  if (label.id !== data.id || data.rows.length !== 50) throw Error('Sai đầu vào.');
  const r = {
    ...label,
    rate: 5,
    duration: 10,
    stats: { samples: 50, searches: 0, found: 0, together: 0, ties: 0 },
  };
  const monitors = {
    single: new PeopleMonitor(1),
    fullFrame: new PeopleMonitor(),
    current: new PeopleMonitor(),
  };
  for (const k of configurations) r[k] = { alerts: [], modes: [], people: [], duplicates: 0 };
  const replay = [];
  for (const [i, row] of data.rows.entries()) {
    const t = i / 5;
    if (row.searched) r.stats.searches++;
    if (row.local) r.stats.found++;
    if (row.together) r.stats.together++;
    if (row.ambiguous) r.stats.ties++;
    for (const k of configurations) {
      const frame = {
        ...row,
        bodies: k === 'fullFrame' || !row.local ? row.bodies : [...row.bodies, row.local],
      };
      const res = k === 'baseline' ? row : monitors[k].step(t, frame, i === 49);
      if (k === 'current') inspect?.(i, row.selected, res);
      for (const e of res.events)
        if (e.kind === 'fall') {
          if (e.at !== t) throw Error('Sai thời điểm.');
          if (k === 'current') replay.push([e.at, e.mode, e.person ?? null]);
          if (r[k].alerts.at(-1) === e.at) {
            r[k].duplicates++;
            continue;
          }
          r[k].alerts.push(e.at);
          r[k].modes.push(e.mode);
          r[k].people.push(e.person ?? null);
        }
    }
  }
  if (JSON.stringify(replay) !== JSON.stringify(data.live)) throw Error('Không khớp ứng dụng.');
  return r;
}
export function study(trial, inspect) {
  const { clips, missing } = manifest(trial);
  if (!clips.length) throw Error('Không có cặp.');
  const measured = clips.map(({ files, ...label }) =>
    directClip(
      label,
      JSON.parse(readFileSync(path(label.id), 'utf8')),
      inspect && ((...args) => inspect(label, ...args)),
    ),
  );
  if (trial === 1) {
    const old = new Map(
      ['prior', 'new', 'unseen'].flatMap((s) => [...originals(s)].map((r) => [r.id, r])),
    );
    for (const clip of measured) {
      const prior = evaluateClip(
        old.get(clip.id),
        JSON.parse(readFileSync(folder + clip.id + '.json', 'utf8')),
      );
      for (const k of configurations)
        if (String(prior[k].alerts) !== String(clip[k].alerts))
          throw Error('Lệch mốc ' + clip.id + ' ' + k);
    }
  }
  return {
    trial,
    missing,
    distinct: measured.reduce((n, c) => n + c.distinct, 0),
    maxErrorMs: Math.max(...measured.map((c) => c.maxErrorMs)),
    ...report(measured, trial !== 1),
  };
}
if (import.meta.main) {
  const [mode, num, part = '1', total = '1'] = process.argv.slice(2);
  const trial = Number(num),
    i = Number(part),
    n = Number(total);
  if (mode === 'report') console.log(JSON.stringify(study(trial)));
  else {
    const { clips, missing } = manifest(trial);
    console.log({ videos: clips.length, missing });
    if (
      mode !== 'capture' ||
      !Number.isInteger(i) ||
      !Number.isInteger(n) ||
      i < 1 ||
      i > n ||
      n > clips.length
    )
      throw Error('Dùng capture 1|2|3 [phần tổng] hoặc report 1|2|3.');
    await capture(clips.filter((_, k) => k % n === i - 1));
  }
}
