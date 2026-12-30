// Post hoc only. Use the identical decoded images for unmasked, left and
// right controls. Never send a subject label into analyze() or export pixels.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { build } from 'esbuild';
import { withApp } from './browser.js';
import { auditJobs } from './audit-seat.js';
import { pairInputs } from './paired-upfall.js';
import { score } from './report-stability.js';

const dir = 'runs/v11/mask/';
export const maskJobs = () =>
  auditJobs()
    .filter((j) => j.activity === 5)
    .flatMap(({ subject }) => [5, 8].map((activity) => ({ subject, activity })));

async function collect(items) {
  const { outputFiles } = await build({
    stdin: {
      contents: `
   import {analyze}from './src/browser/analyze.js';
   export async function run(){
    const video=document.getElementById('movie');
    if(video.videoWidth!==224||video.videoHeight!==224||video.duration!==10)throw Error('Sai nguồn.');
    const frames=[];
    async function pass(side){
      const alerts=[];
      let cursor=0;
      function inspectFrame(ctx){
       if(!side)frames.push(ctx.getImageData(0,0,224,224));
       else{
        ctx.putImageData(frames[cursor],0,0);
        ctx.fillStyle='#808080';
        ctx.fillRect(side==='left'?0:179,0,45,224);
       }
       cursor++;
      }
      const options={inspectFrame,rate:5,usePose:true,useFocus:true,useZoom:true,useSecondary:true,
        reacquire:true,usePosture:true,useStability:true,useKnee:true,useSeat:true};
      for await(const step of analyze(video,options,()=>false)){
       for(const e of step.events)if(e.kind==='fall')alerts.push(e.at);
      }
      if(cursor!==50)throw Error('Thiếu ảnh.');
      return {alerts};
    }
    return {original:await pass(),left:await pass('left'),right:await pass('right')};
   }`,
      resolveDir: process.cwd(),
    },
    write: false,
    bundle: true,
    format: 'iife',
    globalName: 'SeatMask',
  });
  mkdirSync(dir, { recursive: true });
  await withApp(async ({ page, load }) => {
    await page.addScriptTag({ content: outputFiles[0].text });
    for (const { subject, activity } of items) {
      const { id } = pairInputs(subject, activity)[1];
      if (existsSync(dir + id + '.json')) continue;
      await load('data/external/' + id + '.mp4');
      const result = await page.evaluate(() => window.SeatMask.run());
      writeFileSync(dir + id + '.json', JSON.stringify({ id, ...result }));
      console.log(id);
    }
  });
}
function report() {
  const rows = [];
  for (const { subject, activity } of maskJobs()) {
    const clip = pairInputs(subject, activity)[1];
    const r = JSON.parse(readFileSync(dir + clip.id + '.json', 'utf8'));
    if (r.id !== clip.id) throw Error('Sai video.');
    const out = { id: clip.id };
    for (const key of ['original', 'left', 'right']) {
      const { counts } = score({ ...clip, duration: 10 }, r[key]);
      out[key] = { ...counts, alerts: r[key].alerts };
    }
    rows.push(out);
  }
  return rows;
}
if (import.meta.main) {
  const [mode, part = '1', total = '1'] = process.argv.slice(2);
  if (mode === 'report') console.log(JSON.stringify(report()));
  else {
    const i = Number(part),
      n = Number(total);
    if (
      mode !== 'capture' ||
      !Number.isInteger(i) ||
      !Number.isInteger(n) ||
      i < 1 ||
      i > n ||
      n > maskJobs().length
    )
      throw Error('Dùng capture [phần tổng] hoặc report.');
    await collect(maskJobs().filter((_, k) => k % n === i - 1));
  }
}
