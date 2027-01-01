import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { withApp } from '../scripts/browser.js';
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {createYOLOX} from './src/browser/yolox.js';
import {seekStable} from './src/browser/video.js';
export async function check(){
 const v=document.querySelector('#movie'),a=await createYOLOX();
 // Simulate a browser policy which blocks worker construction.
 const prior=window.Worker;
 let b;
 try{
   window.Worker=class{constructor(){throw Error('Unavailable')}};
   b=await createYOLOX();
 }finally{window.Worker=prior}
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 canvas.width=v.videoWidth;canvas.height=v.videoHeight;
 const matches=[];
 for(const t of [0,1,2,3,4]){
   await seekStable(v,t);
   ctx.drawImage(v,0,0);
   const [left,right]=await Promise.all([a(canvas),b(canvas)]);
   matches.push({count:left.length,same:JSON.stringify(left)===JSON.stringify(right)});
 }
 return {worker:a.parallel,fallback:b.parallel,matches};
}`,
  },
  bundle: true,
  write: false,
  format: 'iife',
  globalName: 'Workers',
});
await withApp(async ({ page, load }) => {
  await load('assets/fall-demo.mp4');
  await page.addScriptTag({ content: outputFiles[0].text });
  const result = await page.evaluate(() => window.Workers.check());
  assert.ok(result.worker);
  assert.ok(!result.fallback);
  assert.ok(result.matches.every((r) => r.same));
  assert.ok(result.matches.some((r) => r.count > 0));
  console.log('YOLOX worker and inline predictions match on 5 samples.');
});
