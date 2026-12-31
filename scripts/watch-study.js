import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, mkdir } from 'node:fs/promises';
import { build } from 'esbuild';
import { withApp } from './browser.js';
import { pairInputs } from './paired-upfall.js';
import { matchSides } from './pair-stress.js';
const jobs = [];
function group(key, ids, activities, trials) {
  for (const k of trials)
    for (let i = 0; i < ids.length; i++) {
      const clips = activities.map(
        (a, j) => pairInputs(ids[(i + j) % ids.length], a, j ? 5 - k : k)[0],
      );
      jobs.push({ key, clips });
    }
}
const old = [1, 7, 10, 11, 12],
  walk = [1, 10, 11, 12],
  check = [15, 16, 17];
group('known', old, [3, 3], [2, 3]);
group('walk', walk, [6, 6], [2, 3]);
group('mixed', walk, [3, 6], [2, 3]);
group('check', check, [3, 3], [2, 3]);
const [part = '1', total = '1', mode = 'tiles'] = process.argv.slice(2);
if (!['tiles', 'full'].includes(mode) || !(+part > 0 && +part <= +total)) throw Error('Sai phần.');
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {createWatch} from './src/browser/watch.js';
import {seekStable} from './src/browser/video.js';
export async function run(tiles){
 const v=document.getElementById('movie'),step=await createWatch(v.videoWidth,v.videoHeight,{tiles});
 const alarms=[];let frames=0,both=0,calls=0;const start=performance.now();
 for(let i=0;i<50;i++){
  await seekStable(v,i/5);
  const q=await step(v,i/5);
  frames++;calls+=q.passes;
  const visible=q.people.map(p=>p.body.x/q.aspect);
  if(visible.some(x=>x<.5)&&visible.some(x=>x>=.5))both++;
  for(const e of q.events)if(e.kind==='fall')alarms.push({id:e.id,at:e.at,side:Number(e.x>=.5)});
 }
 return {alarms,both,calls,frames,ms:Math.round(performance.now()-start)};
}`,
  },
  write: false,
  format: 'iife',
  bundle: true,
  globalName: 'Observation',
});
await mkdir('runs', { recursive: true });
const dir = await mkdtemp('runs/watch-');
try {
  await withApp(async ({ page, load }) => {
    await page.addScriptTag({ content: outputFiles[0].text });
    for (const [index, { key, clips }] of jobs.entries()) {
      if (index % Number(total) !== Number(part) - 1) continue;
      const path = dir + '/' + index + '.mp4';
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
        path,
      ]);
      await load(path);
      const { alarms, both, calls, frames, ms } = await page.evaluate(
        (v) => window.Observation.run(v),
        mode === 'tiles',
      );
      const labels = clips.map((c) => (c.fall ? c.interval : { start: Infinity, end: Infinity }));
      const result = matchSides(alarms, labels);
      const extra = alarms.length - result.matched;
      console.log(
        JSON.stringify({
          index,
          key,
          mode,
          both,
          calls,
          frames,
          ms,
          matched: result.matched,
          extra,
          correct: result.matched === clips.filter((c) => c.fall).length && extra === 0,
        }),
      );
    }
  });
} finally {
  await rm(dir, { recursive: true, force: true });
}
