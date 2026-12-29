// Exploratory localization check, chosen after observing the paired data.
// No scene coordinates are used by the application or the scoring rules.
import { build } from 'esbuild';
import { withApp } from './browser.js';

export function regionAtSample(body, aspect) {
  if (!body) return 'missing';
  if (body.x / aspect >= 0.8 && body.y >= 0.25 && body.y <= 0.55) return 'right';
  if (body.x / aspect >= 0.2 && body.x / aspect <= 0.7 && body.y >= 0.55) return 'mat';
  return 'other';
}

if (import.meta.main) {
  const { outputFiles } = await build({
    stdin: {
      contents: `
      import { openPose } from './src/browser/pose.js';
      import { seekTo } from './src/browser/video.js';
      import { torso } from './src/core/fall.js';
      export async function inspect() {
        const video=document.getElementById('movie');
        const {videoWidth:width,videoHeight:height}=video;
        if(width!==224||height!==224)throw Error('Sai kích thước video thăm dò.');
        const engine=await openPose();
        const canvas=document.createElement('canvas');
        canvas.width=width;
        canvas.height=height;
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        const observe=()=>{
          const p=torso(engine.detect(canvas).landmarks[0],1);
          return p?{x:p.x,y:p.y}:null;
        };
        await seekTo(video,0);
        ctx.drawImage(video,0,0);
        const initial=observe();
        await seekTo(video,3);
        ctx.drawImage(video,0,0);
        const frame=ctx.getImageData(0,0,width,height);
        const observed=[initial,observe()];
        const strip=Math.round(width*0.2);
        // Same decoded pixels, same model, same strip width. Never export a frame.
        for(const x of [0,width-strip]){
          ctx.putImageData(frame,0,0);
          ctx.fillStyle='#808080';
          ctx.fillRect(x,0,strip,height);
          observed.push(observe());
        }
        return observed;
      }
    `,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'PoseAudit',
    target: 'es2022',
  });
  const counts = ['0s', '3s', '3s che trái', '3s che phải'].map((condition) => ({
    condition,
    right: 0,
    mat: 0,
    other: 0,
    missing: 0,
  }));
  let switched = 0;
  const movedToMat = [0, 0];
  await withApp(async ({ page, load }) => {
    await page.addScriptTag({ content: outputFiles[0].text });
    for (const subject of [11, 12])
      for (let activity = 1; activity <= 5; activity++) {
        await load('data/external/up-s' + subject + '-a' + activity + '-c2.mp4');
        const points = await page.evaluate(() => window.PoseAudit.inspect());
        const regions = points.map((p) => regionAtSample(p, 1));
        regions.forEach((region, i) => counts[i][region]++);
        for (let i = 0; i < 2; i++)
          if (regions[1] === 'right' && regions[i + 2] === 'mat') movedToMat[i]++;
        if (regions[0] === 'other' && regions[1] === 'right') switched++;
      }
  });
  console.table(counts);
  console.log('Từ ghế phải sang thảm khi che trái, che phải', movedToMat);
  console.log('Từ vùng khác sang vùng ghế phải', switched);
}
