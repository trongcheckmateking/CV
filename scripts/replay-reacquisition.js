// Diagnostic only. Decode a short URFD clip once and run both policies on
// the same pixels. Nothing from the image buffer is written to the report.
import { build } from 'esbuild';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import { prepareRGB } from './urfd-input.js';
import { withApp } from './browser.js';

const { outputFiles } = await build({
  stdin: {
    contents: `
 import { analyze } from './src/browser/analyze.js';
 import { seekTo } from './src/browser/video.js';
 export async function replay(){
   const video=document.getElementById('movie');
   const n=Math.ceil(video.duration*5);
   if(video.videoWidth!==320||video.videoHeight!==240||!(n>=1&&n<=100))
     throw Error('Chỉ nhận đoạn RGB URFD 320 × 240, tối đa 20 giây.');
   const tile=document.createElement('canvas');
   tile.width=320;tile.height=240;
   const source=tile.getContext('2d',{willReadFrequently:true});
   const frames=[];
   for(let i=0;i<n;i++){
     await seekTo(video,i/5);
     source.drawImage(video,0,0);
     frames.push(source.getImageData(0,0,320,240));
   }
   const passes=[];
   for(const reacquire of [false,true,true,false]){
     let cursor=0,resets=0;
     const alerts=[];
     const inspectFrame=ctx=>ctx.putImageData(frames[cursor++],0,0);
     for await(const sample of analyze(video,{rate:5,usePose:true,useFocus:true,useZoom:true,
        useSecondary:true,reacquire,inspectFrame},()=>false)){
       resets+=Number(sample.targetReset);
       for(const event of sample.events)if(event.kind==='fall') alerts.push([event.at,event.mode]);
     }
     if(cursor!==n)throw Error('Thiếu mẫu.');
     passes.push({reacquire,resets,alerts});
   }
   return {samples:n,passes};
 }`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: 'iife',
  globalName: 'PixelReplay',
  target: 'es2022',
});
await mkdir('runs/v07', { recursive: true });
const temp = await mkdtemp('runs/v07/replay-');
try {
  await withApp(async ({ page, load }) => {
    await page.addScriptTag({ content: outputFiles[0].text });
    const ids = process.argv.slice(2);
    for (const id of ids.length
      ? ids
      : ['fall-01', 'fall-14', 'fall-17', 'fall-18', 'adl-16', 'adl-35']) {
      await load(prepareRGB('data/urfd', temp, id));
      const result = await page.evaluate(() => window.PixelReplay.replay());
      console.log(JSON.stringify({ id, ...result }));
    }
  });
} finally {
  await rm(temp, { recursive: true, force: true });
}
