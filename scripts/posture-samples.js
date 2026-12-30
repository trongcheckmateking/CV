// Capture once, evaluate multiple temporal policies on identical observations.
// No media, body traces or per-frame artifacts are checked in.
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { paired, regression } from './compare-focus.js';
import { prepareRGB } from './urfd-input.js';
import { withApp } from './browser.js';
import { fallWindows } from './mcf-labels.js';

export function cohort(set, readPairs = paired) {
  if (set === 'montreal') {
    const result = [];
    for (const camera of [2, 7, 8])
      for (let scenario = 1; scenario <= 24; scenario++) {
        if (camera !== 2 && ![4, 15, 16, 17, 23, 24].includes(scenario)) continue;
        result.push({
          id: 'chute' + String(scenario).padStart(2, '0') + '-cam' + camera,
          scenario,
          camera,
          windows: fallWindows(scenario, camera),
        });
      }
    return result;
  }
  if (set === 'urfd') return regression().filter((c) => !c.id.startsWith('up-'));
  if (!['up', 'rates'].includes(set)) throw Error('Chọn up, rates, urfd hoặc montreal.');
  const items = [...readPairs(), ...regression().filter((c) => c.id.startsWith('up-'))];
  const priority = (c) => (/\-a(2|9)(-|$)/.test(c.id) ? 0 : 1);
  return items
    .filter((c) => set === 'up' || !priority(c))
    .sort((a, b) => priority(a) - priority(b) || (a.camera ?? 1) - (b.camera ?? 1));
}

async function capture(clips, rate, out, live) {
  const { outputFiles } = await build({
    stdin: {
      contents: `
  import {analyze} from './src/browser/analyze.js';
  import {posture} from './src/core/posture.js';
  export async function measure(rate){
    const video=document.getElementById('movie');
    const aspect=video.videoWidth/video.videoHeight;
    const rows=[];
    const options={rate,usePose:true,useFocus:true,useZoom:true,useSecondary:true,reacquire:true,usePosture:${live}};
    for await(const s of analyze(video,options,()=>false)){
      const body=posture(s.recoveredPoints??s.points,aspect);
      const {motion,shape,secondary}=s;
      rows.push({body,motion,shape,secondary,reset:s.targetReset,crop:!!s.recoveredPoints,events:s.events});
    }
    return {duration:video.duration,aspect,rate,rows};
  }`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'PostureTest',
    target: 'es2022',
  });
  await mkdir(out, { recursive: true });
  const temp = await mkdtemp(out + '/rgb-');
  try {
    await withApp(async ({ page, load }) => {
      await page.addScriptTag({ content: outputFiles[0].text });
      for (const { id } of clips) {
        const file = id.startsWith('up-')
          ? 'data/external/' + id + '.mp4'
          : id.startsWith('chute')
            ? 'data/mcf/' + id + '.mp4'
            : prepareRGB('data/urfd', temp, id);
        await load(file);
        const result = await page.evaluate((rate) => window.PostureTest.measure(rate), rate);
        if (result.rows.length !== Math.ceil(result.duration * rate) || !result.rows.length)
          throw Error('Thiếu mẫu ' + id);
        await writeFile(out + '/' + id + '.json', JSON.stringify({ id, ...result }));
        console.log(id, result.rows.length);
      }
    });
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
if (import.meta.main) {
  const [name = 'up', fps = '5', part = '1', count = '1', mode = 'base'] = process.argv.slice(2);
  const i = Number(part),
    n = Number(count),
    rate = Number(fps);
  if (
    !['base', 'live'].includes(mode) ||
    !Number.isInteger(i) ||
    !Number.isInteger(n) ||
    i < 1 ||
    i > n ||
    n > 12 ||
    (name === 'rates' ? ![3, 8].includes(rate) : rate !== 5)
  )
    throw Error('Chọn đúng nhịp và phần từ 1 đến tổng số phần.');
  const clips = cohort(name).filter((_, k) => k % n === i - 1);
  await capture(
    clips,
    rate,
    'runs/v08/' + (mode === 'live' ? 'live/' : '') + rate,
    mode === 'live',
  );
}
