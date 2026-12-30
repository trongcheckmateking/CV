// Capture the actual 0.9 observations once. The new rule works downstream of the tracker.
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile, rename } from 'node:fs/promises';
import { build } from 'esbuild';
import { inputs, heldOut } from './stability-study.js';
import { pairInputs } from './paired-upfall.js';
import { encodeFrames } from './prepare-upfall.js';
import { prepareRGB } from './urfd-input.js';
import { withApp } from './browser.js';

export function jobs(set) {
  if (set === 'exercise' || set === 'squat') return inputs(set);
  if (set === 'prior')
    return heldOut().filter(({ subject, activity }) => subject !== 4 || activity !== 1);
  if (set === 'new')
    return heldOut().map(({ subject, activity }) => ({ subject: subject + 4, activity }));
  if (set === 'dev' || set === 'rates') {
    const all = inputs('dev');
    const knees = ['up-s10-a2', 'up-s1-a2', 'up-s11-a2-c1', 'up-s12-a2-c1'];
    if (set === 'rates') return [...inputs('exercise'), ...all.filter((j) => knees.includes(j.id))];
    return all;
  }
  throw Error('Chọn dev, exercise, squat, rates, prior hoặc new.');
}
export const nameOf = (job) => job.id ?? 's' + job.subject + '-a' + job.activity;
export const pathOf = (set, job) => 'runs/v10/' + set + '/' + nameOf(job) + '.json';
export const ratesFor = (set) => (set === 'rates' ? [3, 8] : [5]);
export async function capture(
  set,
  items,
  {
    dir = 'runs/v10/' + set,
    rates = ratesFor(set),
    encode = set === 'new',
    transform,
    seconds = 10,
  } = {},
) {
  await mkdir(dir, { recursive: true });
  const { outputFiles } = await build({
    stdin: {
      contents: `
 import {analyze} from './src/browser/analyze.js';
 import {posture} from './src/core/posture.js';
 export async function trace(rate){
  const video=document.getElementById('movie'),rows=[];
  const options={rate,usePose:true,useFocus:true,useZoom:true,useSecondary:true,reacquire:true,usePosture:true,useStability:true};
  for await(const r of analyze(video,options,()=>false)){
   const body=posture(r.recoveredPoints??r.points,video.videoWidth/video.videoHeight);
   rows.push({body,motion:r.motion,shape:r.shape,secondary:r.secondary,events:r.events,
    reset:r.targetReset,crop:!!r.recoveredPoints,candidates:r.candidateCount});
  }
  return {duration:video.duration,rate,rows};
 }`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'KneeStudy',
  });
  const temp = await mkdtemp(dir + '/work-');
  try {
    await withApp(async ({ page, load }) => {
      await page.addScriptTag({ content: outputFiles[0].text });
      for (const job of items) {
        const path = dir + '/' + nameOf(job) + '.json';
        if (existsSync(path)) continue;
        const clips = job.id ? [job] : pairInputs(job.subject, job.activity);
        const records = [];
        for (const { files, ...label } of clips) {
          const { id } = label;
          if (files && encode) encodeFrames(files, id);
          const file = id.startsWith('up-')
            ? 'data/external/' + id + '.mp4'
            : id.startsWith('squat-')
              ? 'data/squat/' + id.slice(6) + '.mp4'
              : id.startsWith('chute')
                ? 'data/mcf/' + id + '.mp4'
                : prepareRGB('data/urfd', temp, id);
          await load(transform ? transform(file, label, temp) : file);
          for (const rate of rates) {
            const result = await page.evaluate((rate) => window.KneeStudy.trace(rate), rate);
            if (
              !result.rows.length ||
              result.rows.length !== Math.ceil(rate * result.duration) ||
              (id.startsWith('up-') && result.duration !== seconds)
            )
              throw Error('Sai số mẫu ' + id);
            records.push({ ...label, ...result });
          }
        }
        await writeFile(temp + '/result.json', JSON.stringify(records));
        await rename(temp + '/result.json', path);
        console.log(nameOf(job));
      }
    });
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const [set = 'dev', part = '1', total = '1'] = process.argv.slice(2);
  const all = jobs(set),
    i = Number(part),
    n = Number(total);
  if (!Number.isInteger(i) || !Number.isInteger(n) || i < 1 || i > n || n > all.length)
    throw Error('Sai phần chạy.');
  await capture(
    set,
    all.filter((_, k) => k % n === i - 1),
  );
}
