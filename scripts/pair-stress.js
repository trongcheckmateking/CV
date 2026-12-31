// Supplementary test after the main evaluation. Pair two previously
// measured sources on one canvas without changing either clock.
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { build } from 'esbuild';
import { additional } from './edge-study.js';
import { withApp } from './browser.js';

export function matchSides(observations, labels) {
  const matches = labels.map(({ start, end }, side) =>
    observations.filter((e) => e.side === side && e.id != null && e.at >= start && e.at <= end),
  );
  const both = matches[0].some((a) => matches[1].some((b) => a.id !== b.id));
  return {
    both,
    matched: both ? 2 : Number(matches.some((m) => m.length)),
    unassigned: observations.filter((e) => e.side == null).length,
    cards: observations.length,
  };
}

async function run(coverage, part, total) {
  if (!Number.isInteger(part) || !Number.isInteger(total) || part < 1 || part > total || total > 10)
    throw Error('Sai phần.');
  const { outputFiles } = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `
 import { analyze } from './src/browser/analyze.js';
 import {openPose} from './src/browser/pose.js';
 import {posture} from './src/core/posture.js';
 export async function inspect({useMargin,coverage}){
 const video=document.getElementById('movie');
 if(video.videoWidth!==448||video.videoHeight!==224||video.duration!==10)throw Error('Sai kích thước ảnh ghép.');
 const list=[];
 const counts={raw:0,tiles:0,all:0,visible:0,tracked:0,none:0};
 const both=bodies=>bodies.some(b=>b.x<1)&&bodies.some(b=>b.x>=1);
 let source;
 const net=coverage?await openPose(true):null;
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=224;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 const detect=(image,ratio)=>net.detect(image).landmarks.map(p=>posture(p,ratio)).filter(Boolean);
 let merged=0,added=0,samples=0;
 const options={rate:5,usePose:true,useFocus:true,useZoom:true,usePosture:true,useStability:true,useKnee:true,useSeat:true,usePeople:true,useRecovery:true,useEdge:true,useAxis:true,useMargin,
 inspectFrame(ctx){source=ctx.canvas;},
 inspectPeople({tracked,bodies,local}){
 if(coverage){
    counts.all+=Number(both(local?[...bodies,local]:bodies));
    counts.visible+=Number(both(tracked.visible.map(v=>v.body)));
    counts.tracked+=Number(tracked.visible.length===2);
    counts.none+=Number(!tracked.visible.length);
 }
 for(const e of tracked.events){
 if(e.kind!=='fall')continue;
 if(e.repeatOf!=null){merged++;continue;}
 if(e.companion)added++;
 const person=tracked.visible.filter(v=>v.id===e.person);
 const side=person.length===1?Number(person[0].body.x>=1):null;
 list.push({at:e.at,id:e.person??null,side});
 }
 }};
 for await (const row of analyze(video,options,()=>false)){
   samples++;
   // Extra measurements after each decision. Never feed tile poses to
   // the tracker, or presentation IDs back to the global detector.
   if(coverage){
     counts.raw+=Number(both(detect(source,2)));
     let found=0;
     for(let side=0;side<2;side++){
       ctx.drawImage(source,side*224,0,224,224,0,0,224,224);
       if(detect(canvas,1).length)found++;
     }
     counts.tiles+=Number(found===2);
   }
 }
 if(samples!==50)throw Error('Thiếu mẫu.');
 return {list,merged,added,counts};
 }`,
    },
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'Stress',
  });
  const dir = await mkdtemp(join(tmpdir(), 'pair-'));
  const pool = additional('margin').clips.filter((c) => c.activity === 3 && c.camera === 1);
  const subjects = [1, 7, 10, 11, 12];
  const results = [];
  try {
    await withApp(async ({ page, load }) => {
      await page.addScriptTag({ content: outputFiles[0].text });
      for (const trial of [2, 3])
        for (const [i, subject] of subjects.entries()) {
          if (((trial - 2) * subjects.length + i) % total !== part - 1) continue;
          const clips = [subject, subjects[(i + 1) % subjects.length]].map((id, j) =>
            pool.find((c) => c.subject === id && c.id.endsWith('-t' + (j ? 5 - trial : trial))),
          );
          if (!clips.every(Boolean)) throw Error('Thiếu video ngã ngửa.');
          const target = join(dir, trial + '-' + subject + '.mp4');
          execFileSync('ffmpeg', [
            '-loglevel',
            'error',
            ...clips.flatMap((c) => ['-i', 'data/external/' + c.id + '.mp4']),
            '-filter_complex',
            'hstack=inputs=2',
            '-an',
            '-c:v',
            'libx264',
            '-threads',
            '1',
            '-crf',
            '16',
            '-g',
            '5',
            target,
          ]);
          const row = { trial, subject };
          for (const key of coverage ? ['current'] : ['baseline', 'current']) {
            await load(target);
            const { list, merged, added, counts } = await page.evaluate(
              (options) => window.Stress.inspect(options),
              { useMargin: key === 'current', coverage },
            );
            if (coverage) row.counts = counts;
            row[key] = {
              ...matchSides(
                list,
                clips.map((c) => c.interval),
              ),
              merged,
              added,
            };
          }
          console.error(trial, subject);
          results.push(row);
        }
    });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  console.log(JSON.stringify(results));
}
if (import.meta.main) {
  const [mode = 'compare', part = '1', total = '1'] = process.argv.slice(2);
  if (!['compare', 'coverage'].includes(mode)) throw Error('Chọn compare hoặc coverage.');
  await run(mode === 'coverage', Number(part), Number(total));
}
