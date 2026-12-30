import { build } from 'esbuild';
import { withApp } from './browser.js';
import { localize } from './compare-focus.js';
import { mkdir, writeFile } from 'node:fs/promises';

const mode = process.argv[2];
if (!['v08', 'v09'].includes(mode)) throw Error('Chọn v08 hoặc v09.');
const out = 'runs/v09/repeat/' + mode;
await mkdir(out, { recursive: true });
const { outputFiles } = await build({
  stdin: {
    contents: `
import {analyze} from './src/browser/analyze.js';
import {torso} from './src/core/fall.js';
export async function measure(useStability){
 const video=document.getElementById('movie');
 const frames=[],timestamps=[],positions=[],alerts=[];
 let resets=0;
 function inspectFrame(ctx){
  let ts=null;
  if(typeof VideoFrame!=='undefined'){
    const frame=new VideoFrame(video);
    ts=frame.timestamp/1e6;
    frame.close();
  }
  timestamps.push(ts);
  const bytes=ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height).data;
  let h=2166136261;
  for(let i=0;i<bytes.length;i++)h=Math.imul(h^bytes[i],16777619);
  frames.push(h>>>0);
 }
 const options={rate:5,usePose:true,useZoom:true,useFocus:true,reacquire:true,usePosture:true,useStability,inspectFrame};
 for await(const r of analyze(video,options,()=>false)){
  if([3,6,9,12,15,20].includes(frames.length-1))positions.push(torso(r.recoveredPoints??r.points,1));
  resets+=Number(r.targetReset);
  alerts.push(...r.events.filter(e=>e.kind==='fall').map(e=>e.at));
 }
 return {frames,timestamps,positions,alerts,resets};
}`,
    resolveDir: process.cwd(),
  },
  write: false,
  bundle: true,
  format: 'iife',
  globalName: 'Study',
});
for (let i = 1; i <= 3; i++)
  await withApp(async ({ load, page }) => {
    await page.addScriptTag({ content: outputFiles[0].text });
    for (const [s, a] of [
      [12, 1],
      [11, 4],
    ]) {
      const id = 'up-s' + s + '-a' + a + '-c2';
      await load('data/external/' + id + '.mp4');
      const { positions, ...result } = await page.evaluate(
        (flag) => window.Study.measure(flag),
        mode === 'v09',
      );
      if (result.frames.length !== 50) throw Error('Thiếu khung hình.');
      const zones = localize(s, a, positions);
      await writeFile(out + '/' + id + '-' + i + '.json', JSON.stringify({ ...result, zones }));
      console.log(
        i,
        id,
        zones.target,
        result.resets,
        result.alerts,
        result.timestamps.filter((t, i) => t !== null && Math.abs(t - i / 5) > 0.01).length,
      );
    }
  });
