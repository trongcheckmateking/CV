// Freeze eligibility on the earlier detector. Missing RC tracks stay in the denominator.
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { withApp } from './browser.js';
import { references, maskFile } from './edge-study.js';
import { inside, outcome } from './audit-recovery.js';
const read = (file) => JSON.parse(readFileSync(file));
const boxes = read('runs/v14/boxes.json');
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {createWatch} from './src/browser/watch.js';
import {seekStable} from './src/browser/video.js';
export async function run({i,profile}){
 const v=document.getElementById('movie'),canvas=document.createElement('canvas');
 canvas.width=canvas.height=224;
 const ctx=canvas.getContext('2d');
 const step=await createWatch(224,224,{profile});
 const rows=[];
 for(let j=0;j<i+3;j++){
  await seekStable(v,j/5);ctx.drawImage(v,0,0,224,224);
  if(j>=i-4&&j<i){ctx.fillStyle='#808080';ctx.fillRect(68,0,88,224)}
  const q=await step(canvas,j/5);
  rows.push({visible:q.people.map(({id,body:{x,y}})=>({id,body:{x,y}}))});
 }
 return rows;
}`,
  },
  format: 'iife',
  globalName: 'MaskRC',
  bundle: true,
  write: false,
});
const counts = {
  eligible: 0,
  noStart: 0,
  seenWhileMasked: 0,
  same: 0,
  changed: 0,
  missing: 0,
  switched: 0,
  allThree: 0,
};
await withApp(async ({ page, load }) => {
  await page.addScriptTag({ content: outputFiles[0].text });
  for (const [id, marks] of Object.entries(references())) {
    const who = (q, k) => q.visible.filter((p) => inside(p.body, boxes[id][k].actor));
    const seen = (rows, i) => rows.slice(i - 4, i).some((q, j) => who(q, i - 4 + j).length);
    await load('data/external/' + id + '.mp4');
    for (const [mark, { i }] of marks.entries()) {
      if (i < 5) continue;
      const reference = read(maskFile(id, mark)).rows.map((r) => r.tracked);
      if (
        reference[i - 5].ambiguous ||
        who(reference[i - 5], i - 5).length !== 1 ||
        seen(reference, i)
      )
        continue;
      counts.eligible++;
      const rows = await page.evaluate((i) => window.MaskRC.run(i), {
        i,
        profile: process.argv[2] || 'auto',
      });
      const before = who(rows[i - 5], i - 5);
      if (before.length !== 1) {
        counts.noStart++;
        continue;
      }
      if (seen(rows, i)) {
        counts.seenWhileMasked++;
        continue;
      }
      const states = rows.slice(i).map((q, j) => outcome(q, before[0].id, boxes[id][i + j]));
      counts[states[0]]++;
      if (states.every((s) => s === 'same')) counts.allThree++;
    }
  }
});
console.log(JSON.stringify(counts));
