// Exploratory sensitivity check after locking 0.13. Occlude the central
// strip before motion estimation AND pose inference. No exported images.
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { withApp } from './browser.js';
import { inside, outcome } from './audit-recovery.js';
const mark = Number(process.argv[2] ?? 2);
if (![0, 1, 2].includes(mark)) throw Error('Chọn mốc 0, 1 hoặc 2.');

const refs = JSON.parse(readFileSync('runs/v12/ref2.json', 'utf8'));
const boxes = JSON.parse(readFileSync('runs/v13/boxes.json', 'utf8'));
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import { analyze } from './src/browser/analyze.js';
import { PeopleMonitor } from './src/core/people.js';
export async function run(stop){
 const video=document.getElementById('movie');
 if(video.videoWidth!==224||video.videoHeight!==224||video.duration!==10)throw Error('Sai video.');
 const rows=[],base=new PeopleMonitor();
 let i=0;
 const options={rate:5,limit:(stop+1)/5,usePose:true,useFocus:true,useZoom:true,useSecondary:true,reacquire:true,usePosture:true,useStability:true,useKnee:true,useSeat:true,usePeople:true,useRecovery:true,useHints:true,
 inspectFrame(ctx){
 if(i>=stop-4 && i<stop){
 ctx.fillStyle='#808080';
 ctx.fillRect(68,0,88,224);
 }
 i++;
 },
 inspectPeople({tracked,local,bodies,...frame}){
    const original=base.step(rows.length/5,{...frame,bodies:local?[...bodies,local]:bodies});
    rows.push({tracked:original,next:tracked});
 }
 };
 for await(const sample of analyze(video,options,()=>false)){rows.at(-1).hints=sample.people.map(p=>p.hint??null)}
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
const stats = {
  early: 0,
  noStart: 0,
  suggested: 0,
  wrong: 0,
  stillSeen: 0,
  eligible: 0,
  baseline: counts(),
  current: counts(),
};
await withApp(async ({ page, load }) => {
  await page.addScriptTag({ content: outputFiles[0].text });
  for (const [id, marks] of Object.entries(refs)) {
    const target = marks[mark],
      i = target.i;
    if (i < 5) {
      stats.early++;
      continue;
    }
    await load('data/external/' + id + '.mp4');
    const rows = await page.evaluate((stop) => window.Masked.run(stop), i);
    const next = rows.map((r) => r.next);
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
    const stable = next[i - 5].visible[start.visible.indexOf(hits[0])].id;
    for (const [j, v] of next[i].visible.entries()) {
      if (rows[i].hints[j] === stable) {
        if (inside(v.body, target.actor)) stats.suggested++;
        else stats.wrong++;
      } else if (rows[i].hints[j] != null && inside(v.body, target.actor)) stats.wrong++;
    }
    stats.eligible++;
    stats.baseline[outcome(rows[i].tracked, hits[0].id, target)]++;
    stats.current[outcome(next[i], stable, target)]++;
  }
});
console.log(JSON.stringify(stats));
