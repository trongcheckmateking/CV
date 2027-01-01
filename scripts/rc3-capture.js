// Collect private observations, never frames. Run on local clips only.
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { withApp } from './browser.js';
const [set = 'normal', part = 1, count = 1] = process.argv.slice(2);
const dir = 'runs/rc3/' + set;
mkdirSync(dir, { recursive: true });
const rows = readFileSync('reports/RC2-UP-Fall.csv', 'utf8')
  .trim()
  .split('\n')
  .slice(1)
  .map((s) => s.split(','));
const external = ['home', 'coffee'].includes(set);
const dark = ['dark', 'boost'].includes(set);
if (!external && !dark && set !== 'normal') throw Error('Sai nhóm');
const targets = external
  ? Array.from({ length: set === 'home' ? 8 : 20 }, (_, i) => set + '-' + (i + 1))
  : rows
      .filter(([key]) => key === 'fresh' || (!dark && key === 'pixels'))
      .sort((a, b) => {
        const rank = (r) =>
          Number(r[3] === '1' && !r[7].split(' ').some((t) => t && +t >= +r[4] && +t <= +r[5])) *
            2 +
          Number(r[0] === 'fresh');
        return rank(b) - rank(a);
      })
      .map((r) => r[1]);
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {createWatch} from './src/browser/watch.js';
import {seekStable} from './src/browser/video.js';
export async function collect(external,dark,lowLight){
 const v=document.querySelector('#movie'),out=[];
 const c=document.createElement('canvas');
 c.width=v.videoWidth;c.height=v.videoHeight;
 const ctx=c.getContext('2d',{willReadFrequently:true});
 const step=await createWatch(v.videoWidth,v.videoHeight,{profile:'sequence',lowLight,inspect:(t,bodies,observation)=>out.push({t,bodies,...observation})});
 for(let i=0;i<(external?Math.ceil(v.duration*5-1e-6):50);i++){
  await seekStable(v,i/5);
  if(dark){
   ctx.drawImage(v,0,0);
   const p=ctx.getImageData(0,0,c.width,c.height);
   for(let j=0;j<p.data.length;j++)if(j%4!==3)p.data[j]=Math.round(p.data[j]*.22+4);
   ctx.putImageData(p,0,0);
  }
  const q=await step(dark?c:v,i/5);
  out.at(-1).alerts=q.events.filter(e=>e.kind==='fall').map(e=>e.at);
 }
 return out;
}`,
  },
  bundle: true,
  write: false,
  format: 'iife',
  globalName: 'Capture',
});
await withApp(async ({ page, load }) => {
  await page.addScriptTag({ content: outputFiles[0].text });
  for (const [i, id] of targets.entries()) {
    if (i % Number(count) !== Number(part) - 1 || existsSync(dir + '/' + id + '.json')) continue;
    await load((external ? 'data/le2i/' : 'data/external/') + id + '.mp4');
    const result = await page.evaluate(
      (args) => window.Capture.collect(...args),
      [external, dark, set === 'boost'],
    );
    if (!result.length || (!external && result.length !== 50)) throw Error('Thiếu mẫu');
    writeFileSync(dir + '/' + id + '.json', JSON.stringify(result));
  }
});
