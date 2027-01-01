import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { withApp } from '../scripts/browser.js';
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {openCrop,openPose} from './src/browser/pose.js';
import {seekStable} from './src/browser/video.js';
import {crops} from './src/core/sequence.js';
export async function test(){
 const v=document.querySelector('#movie'),net=await openPose(true),run=await openCrop();
 const [r]=crops(v.videoWidth,v.videoHeight);
 const canvas=document.createElement('canvas');
 canvas.width=r.width;canvas.height=v.videoHeight;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 const rows=[];
 for(const t of [0,1,2,3,4]){
  await seekStable(v,t);
  ctx.drawImage(v,0,0);
  const parallel=await run?.(ctx.getImageData(0,0,canvas.width,canvas.height));
  const inline=net.detect(canvas).landmarks;
  rows.push({parallel:parallel?.length,n:inline.length,same:JSON.stringify(parallel)===JSON.stringify(inline)});
 }
 return rows;
}`,
  },
  bundle: true,
  format: 'iife',
  globalName: 'Crop',
  write: false,
});
await withApp(async ({ page, load }) => {
  await load('assets/fall-company.mp4');
  await page.addScriptTag({ content: outputFiles[0].text });
  const rows = await page.evaluate(() => window.Crop.test());
  console.log(rows);
  assert.ok(rows.some((r) => r.n > 0));
  assert.ok(rows.every((r) => r.same));
});
