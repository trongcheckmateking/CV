// Exploratory sensitivity check after locking 0.13. Occlude the central
// strip before motion estimation AND pose inference. No exported images.
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { withApp } from './browser.js';
import { inside, outcome } from './audit-recovery.js';
import { RelinkRule } from '../src/core/relink.js';

const refs = JSON.parse(readFileSync('runs/v12/ref2.json', 'utf8'));
const boxes = JSON.parse(readFileSync('runs/v13/boxes.json', 'utf8'));
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import { analyze } from './src/browser/analyze.js';
export async function run(stop){
 const video=document.getElementById('movie');
 if(video.videoWidth!==224||video.videoHeight!==224||video.duration!==10)throw Error('Sai video.');
 const rows=[];
 let i=0;
 const options={rate:5,limit:(stop+1)/5,usePose:true,useFocus:true,useZoom:true,useSecondary:true,reacquire:true,usePosture:true,useStability:true,useKnee:true,useSeat:true,usePeople:true,
 inspectFrame(ctx){
 if(i>=stop-4 && i<stop){
 ctx.fillStyle='#808080';
 ctx.fillRect(68,0,88,224);
 }
 i++;
 },
 inspectPeople({tracked,motion}){rows.push({tracked,motion})}
 };
 for await(const sample of analyze(video,options,()=>false)){}
 if(rows.length!==stop+1 || rows.length!==i)throw Error('Sai số ảnh.');
 return rows;
}
`,
  },
  bundle: true,
  format: 'iife',
  globalName: 'Masked',
  write: false,
});
if (Object.keys(refs).length !== 12) throw Error('Cần 12 video.');
const counts = () => ({ same: 0, changed: 0, missing: 0, switched: 0 });
const stats = { noStart: 0, stillSeen: 0, eligible: 0, baseline: counts(), current: counts() };
await withApp(async ({ page, load }) => {
  await page.addScriptTag({ content: outputFiles[0].text });
  for (const [id, marks] of Object.entries(refs)) {
    const target = marks[2],
      i = target.i;
    if (i < 5) throw Error('Thiếu đoạn trước.');
    await load('data/external/' + id + '.mp4');
    const rows = await page.evaluate((stop) => window.Masked.run(stop), i);
    const rule = new RelinkRule();
    const next = rows.map(({ tracked, motion }, j) => rule.step(j / 5, tracked, motion));
    const start = rows[i - 5].tracked;
    const hits = start.visible.filter((v) => inside(v.body, boxes[id][i - 5].actor));
    if (start.ambiguous || hits.length !== 1) {
      stats.noStart++;
      continue;
    }
    if (
      rows
        .slice(i - 4, i)
        .some(({ tracked }, j) =>
          tracked.visible.some((v) => inside(v.body, boxes[id][i - 4 + j].actor)),
        )
    ) {
      stats.stillSeen++;
      continue;
    }
    const stable = next[i - 5].visible.find((v) => v.body === hits[0].body).id;
    stats.eligible++;
    stats.baseline[outcome(rows[i].tracked, hits[0].id, target)]++;
    stats.current[outcome(next[i], stable, target)]++;
  }
});
console.log(JSON.stringify(stats));
