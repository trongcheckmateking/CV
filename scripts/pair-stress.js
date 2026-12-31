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

async function run() {
  const { outputFiles } = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `
 import { analyze } from './src/browser/analyze.js';
 export async function inspect(useMargin){
 const video=document.getElementById('movie');
 if(video.videoWidth!==448||video.videoHeight!==224||video.duration!==10)throw Error('Sai kích thước ảnh ghép.');
 const list=[];
 let merged=0,added=0,samples=0;
 const options={rate:5,usePose:true,useFocus:true,useZoom:true,usePosture:true,useStability:true,useKnee:true,useSeat:true,usePeople:true,useRecovery:true,useEdge:true,useAxis:true,useMargin,
 inspectPeople({tracked}){
 for(const e of tracked.events){
 if(e.kind!=='fall')continue;
 if(e.repeatOf!=null){merged++;continue;}
 if(e.companion)added++;
 const person=tracked.visible.filter(v=>v.id===e.person);
 const side=person.length===1?Number(person[0].body.x>=1):null;
 list.push({at:e.at,id:e.person??null,side});
 }
 }};
 for await (const row of analyze(video,options,()=>false)) samples++;
 if(samples!==50)throw Error('Thiếu mẫu.');
 return {list,merged,added};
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
          for (const key of ['baseline', 'current']) {
            await load(target);
            const { list, merged, added } = await page.evaluate(
              (margin) => window.Stress.inspect(margin),
              key === 'current',
            );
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
if (import.meta.main) await run();
