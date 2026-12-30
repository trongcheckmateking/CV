// Offline only. Run each held-out pair as a unit, never send its labels to the app.
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { build } from 'esbuild';
import { withApp } from './browser.js';
import { cohort } from './posture-samples.js';
import { prepareRGB } from './urfd-input.js';
import { pairInputs } from './paired-upfall.js';
import { encodeFrames } from './prepare-upfall.js';
import { localize } from './compare-focus.js';

export const heldOut = () =>
  [2, 3, 4, 5].flatMap((subject) =>
    Array.from({ length: 11 }, (_, i) => ({ subject, activity: i + 1 })),
  );
export function inputs(set) {
  if (set === 'new') return heldOut();
  if (set === 'squat')
    return Array.from({ length: 10 }, (_, i) => ({ id: 'squat-' + i, fall: false }));
  if (set === 'exercise')
    return ['w1', 'w2', 'w3', 'w4'].map((file) => ({ id: 'squat-' + file, fall: false }));
  if (set === 'rates')
    return cohort('up').filter((c) =>
      ['up-s11-a4-c2', 'up-s12-a1-c2', 'up-s10-a2', 'up-s10-a5'].includes(c.id),
    );
  if (set === 'dev') return [...cohort('up'), ...cohort('urfd'), ...cohort('montreal')];
  throw Error('Chọn dev, rates, squat, exercise hoặc new.');
}

async function bundle() {
  const { outputFiles } = await build({
    stdin: {
      contents: `
 import {analyze}from './src/browser/analyze.js';
 import {torso}from './src/core/fall.js';
 export async function measure({rate,paired,audit}){
  const video=document.getElementById('movie');
  const n=Math.ceil(video.duration*rate),frames=[];
  if(paired && video.videoWidth*video.videoHeight*n>32000000)throw Error('Quá giới hạn RAM của phép đo cùng hình.');
  async function pass(useStability){
   let cursor=0,resets=0,missing=0,review=0;
   const alerts=[],modes=[],positions=[],cleared=[],previous=[];
   function inspectFrame(ctx){
    if(useStability)frames.push(ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height));
    else ctx.putImageData(frames[cursor],0,0);
   }
   const options={rate,useZoom:true,usePose:true,useFocus:true,reacquire:true,usePosture:true,useStability,
     inspectFrame:paired?inspectFrame:null};
   for await (const r of analyze(video,options,()=>false)){
    if(audit && [3,6,9,12,15,20].includes(cursor))positions.push(torso(r.recoveredPoints??r.points,1));
    resets+=Number(r.targetReset);missing+=Number(!r.hasBody);
    if(r.clearedAt!=null)cleared.push([r.clearedAt,cursor/rate]);
    if(r.postureAlert)previous.push(r.postureAlert.at);
    for(const e of r.events){
     if(e.kind==='review')review++;
     if(e.kind==='fall'){alerts.push(e.at);modes.push(e.mode);}
    }
    cursor++;
   }
   if(!n||cursor!==n || paired && frames.length!==n)throw Error('Thiếu mẫu.');
   return {alerts,modes,review,missing,resets,positions,cleared,previous};
  }
  const current=await pass(true),baseline=paired?await pass(false):undefined;
  return {duration:video.duration,samples:n,rate,current,baseline};
 }`,
      resolveDir: process.cwd(),
    },
    write: false,
    bundle: true,
    format: 'iife',
    globalName: 'StabilityTest',
  });
  return outputFiles[0].text;
}

async function run(set, part, count) {
  const dir = 'runs/v09/' + set;
  const jobs = inputs(set).filter((_, i) => i % count === part - 1);
  await mkdir(dir, { recursive: true });
  const temp = await mkdtemp(dir + '/temp-');
  const code = await bundle();
  try {
    await withApp(async ({ page, load }) => {
      await page.addScriptTag({ content: code });
      for (const job of jobs) {
        const name = job.id ?? 's' + job.subject + '-a' + job.activity;
        const target = dir + '/' + name + '.json';
        if (existsSync(target)) continue;
        const clips = set === 'new' ? pairInputs(job.subject, job.activity) : [job];
        const rows = [];
        for (const {
          id,
          files,
          subject,
          activity,
          camera,
          fall,
          interval,
          windows,
          distinct,
          maxErrorMs,
        } of clips) {
          if (files) encodeFrames(files, id);
          const file = id.startsWith('up-')
            ? 'data/external/' + id + '.mp4'
            : id.startsWith('squat-')
              ? 'data/squat/' + id.split('-')[1] + '.mp4'
              : id.startsWith('chute')
                ? 'data/mcf/' + id + '.mp4'
                : prepareRGB('data/urfd', temp, id);
          await load(file);
          for (const rate of set === 'rates' ? [3, 5, 8] : [5]) {
            const audit = set === 'dev' && camera === 2 && fall;
            const result = await page.evaluate((o) => window.StabilityTest.measure(o), {
              rate,
              audit,
              paired: set !== 'dev',
            });
            if (id.startsWith('up-') && result.duration !== 10) throw Error('Sai thời lượng.');
            if (audit) result.zones = localize(subject, activity, result.current.positions);
            for (const pass of [result.current, result.baseline]) if (pass) delete pass.positions;
            rows.push({
              id,
              subject,
              camera,
              activity,
              fall,
              interval,
              windows,
              distinct,
              maxErrorMs,
              ...result,
            });
          }
        }
        await writeFile(target, JSON.stringify(rows), { flag: 'wx' });
        console.log(name);
      }
    });
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
if (import.meta.main) {
  const [set = 'dev', i = '1', n = '1'] = process.argv.slice(2);
  const part = Number(i),
    count = Number(n);
  if (
    !Number.isInteger(part) ||
    !Number.isInteger(count) ||
    part < 1 ||
    part > count ||
    count > (set === 'new' ? heldOut().length : 12)
  )
    throw Error('Sai phần chạy.');
  await run(set, part, count);
}
