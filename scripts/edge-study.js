import { mkdirSync, existsSync, readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { withApp } from './browser.js';
import { save } from './people-samples.js';
import { pairInputs } from './paired-upfall.js';
import { capture } from './people-study.js';

export const later = ['other', 'later2', 'later3'];
export function additional(group) {
  if (group === 'margin') {
    const sets = [2, 3].map((trial) => pairs([1, 7, 10, 11, 12], [3, 6], trial));
    return { clips: sets.flatMap((q) => q.clips), missing: sets.flatMap((q) => q.missing) };
  }
  if (!later.includes(group) && group !== 'third')
    throw Error('Chọn other, later2, later3, third hoặc margin.');
  const other = group === 'other' || group === 'third';
  return pairs(
    other ? [2, 3, 4, 5, 6, 8, 9, 13, 14, 15, 16, 17] : [11, 12],
    other ? [3, 6] : [5, 8, 9],
    group === 'later3' || group === 'third' ? 3 : 2,
  );
}
function pairs(subjects, activities, trial) {
  const clips = [],
    missing = [];
  for (const subject of subjects) {
    for (const activity of activities) {
      try {
        const pair = pairInputs(subject, activity, trial);
        if (pair[0].fall && !pair[0].interval) throw Error('Thiếu nhãn liên tục.');
        if (pair.some((c) => !c.files.every((f) => existsSync(f)))) throw Error('Thiếu ảnh.');
        clips.push(...pair);
      } catch (e) {
        missing.push({
          subject,
          activity,
          trial,
          reason: e.code === 'ENOENT' ? 'Thiếu CSV' : e.message,
        });
      }
    }
  }
  return { clips, missing };
}
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
export const references = () => read('runs/v12/ref2.json');
export const maskFile = (id, mark, live = false) =>
  (live ? 'runs/v14/live/' : 'runs/v14/mask/') + id + '-' + mark + '.json';
export async function masked(mark, live, clips = references(), axis = false, margin = false) {
  const { outputFiles } = await build({
    stdin: {
      contents: `
import { analyze } from './src/browser/analyze.js';
export async function run(stop){
 const video=document.getElementById('movie');
 if(video.videoWidth!==224||video.videoHeight!==224||video.duration!==10)throw Error('Sai video.');
 const rows=[];
 let i=0;
 const options={rate:5,limit:(stop+3)/5,usePose:true,useFocus:true,useZoom:true,useSecondary:true,reacquire:true,usePosture:true,useStability:true,useKnee:true,useSeat:true,usePeople:true,useRecovery:true,useHints:true,useEdge:${live},useAxis:${axis},useMargin:${margin},
 inspectFrame(ctx){
 if(i>=stop-4 && i<stop){
 ctx.fillStyle='#808080';
 ctx.fillRect(68,0,88,224);
 }
 i++;
 },
 inspectPeople({tracked,motion}){rows.push({tracked,motion})}
 };
 for await(const sample of analyze(video,options,()=>false))rows.at(-1).hints=sample.people.map(p=>p.hint??null);
 if(rows.length!==stop+3 || rows.length!==i)throw Error('Sai số ảnh.');
 return rows;
}
`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'Mask',
  });
  const folder = margin
    ? 'runs/v16/live'
    : axis
      ? 'runs/v15/live'
      : live
        ? 'runs/v14/live'
        : 'runs/v14/mask';
  mkdirSync(folder, { recursive: true });
  await withApp(async ({ page, load }) => {
    await page.addScriptTag({ content: outputFiles[0].text });
    for (const [id, refs] of Object.entries(clips)) {
      const i = refs[mark].i,
        file = axis ? folder + '/' + id + '-' + mark + '.json' : maskFile(id, mark, live);
      if (i < 5 || existsSync(file)) continue;
      await load('data/external/' + id + '.mp4');
      const rows = await page.evaluate((stop) => window.Mask.run(stop), i);
      save(file, { id, i, rows });
      console.log(id, mark);
    }
  });
}
if (import.meta.main) {
  const [action, a = '1', b = '1'] = process.argv.slice(2);
  if (['mask', 'live'].includes(action) && ['0', '1', '2'].includes(a))
    await masked(Number(a), action === 'live');
  else if (action === 'list')
    for (const key of later) {
      const { clips, missing } = additional(key);
      console.log(key, clips.length, missing);
    }
  else if (
    ['capture', 'third', 'margin'].includes(action) &&
    Number.isInteger(+a) &&
    Number.isInteger(+b) &&
    +a >= 1 &&
    +a <= +b
  )
    await capture(
      (action !== 'capture'
        ? additional(action).clips
        : later.flatMap((key) => additional(key).clips)
      ).filter((_, i) => i % b === a - 1),
    );
  else throw Error('Dùng list, mask|live 0|1|2 hoặc capture|third|margin [phần tổng].');
}
