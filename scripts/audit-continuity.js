import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { withApp } from './browser.js';
import { inside, outcome } from './audit-recovery.js';
import { references, maskFile } from './edge-study.js';
import { Continuity } from '../src/core/continuity.js';

const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const variants = { baseline: null, crop: { join: false }, join: { search: false }, current: {} };
async function reader(page) {
  const { outputFiles } = await build({
    stdin: {
      contents: `
import { gapReader } from './src/browser/continuity.js';
import { seekStable } from './src/browser/video.js';
const canvas=document.createElement('canvas');canvas.width=canvas.height=224;
const ctx=canvas.getContext('2d',{willReadFrequently:true});
const read=gapReader(canvas);
export async function detect([i,p]){
 const v=document.getElementById('movie');
 await seekStable(v,i/5);
 ctx.drawImage(v,0,0,224,224);
 return (await read(p))?.body;
}`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'Gap',
  });
  await page.addScriptTag({ content: outputFiles[0].text });
  return (i, p) => page.evaluate((args) => window.Gap.detect(args), [i, p]);
}
function score(rows, boxes, i, code, hits) {
  const from = i - 5;
  const old = rows[from].visible[hits].id;
  const states = rows.slice(i).map((r, d) => outcome(r, old, boxes[i + d]));
  code[states[0]]++;
  const seen = states.findIndex((s) => s === 'same' || s === 'changed');
  const same = states.indexOf('same');
  code.seen[seen === -1 ? 3 : seen]++;
  code.kept[same === -1 ? 3 : same]++;
}
const counts = () => ({
  same: 0,
  changed: 0,
  missing: 0,
  switched: 0,
  seen: [0, 0, 0, 0],
  kept: [0, 0, 0, 0],
});
export async function audit(verify = false) {
  const marks = [0, 1, 2].map(() =>
    Object.fromEntries(Object.keys(variants).map((k) => [k, counts()])),
  );
  const boxes = read('runs/v14/boxes.json');
  const extra = {
    early: 0,
    noStart: 0,
    stillSeen: 0,
    eligible: 0,
    lookups: 0,
    found: 0,
    correctHints: 0,
    wrongHints: 0,
  };
  await withApp(async ({ page, load }) => {
    const detect = await reader(page);
    for (const [id, refs] of Object.entries(references())) {
      let loaded = false;
      for (const [mark, target] of refs.entries()) {
        const i = target.i;
        if (i < 5) {
          extra.early++;
          continue;
        }
        const data = read(maskFile(id, mark)),
          rows = data.rows;
        if (data.id !== id || data.i !== i || rows.length !== i + 3) throw Error('Sai đoạn che.');
        const a = rows[i - 5].tracked;
        const hits = a.visible.filter((v) => inside(v.body, boxes[id][i - 5].actor));
        if (a.ambiguous || hits.length !== 1) {
          extra.noStart++;
          continue;
        }
        if (
          rows
            .slice(i - 4, i)
            .some(({ tracked }, j) =>
              tracked.visible.some((v) => inside(v.body, boxes[id][i - 4 + j].actor)),
            )
        ) {
          extra.stillSeen++;
          continue;
        }
        extra.eligible++;
        const patches = new Map();
        for (const [k, options] of Object.entries(variants)) {
          const tracker = options && new Continuity(options);
          const seq = [];
          for (const [j, { tracked }] of rows.entries()) {
            const t = j / 5;
            if (!tracker) {
              seq.push(tracked);
              continue;
            }
            const plan = tracker.plan(t, tracked);
            // Patches only affect the visible frame, never the stored history.
            // Earlier covered or pre-gap frames do not contribute to this metric.
            let patch;
            if (plan.target && j >= i) {
              const key = JSON.stringify([j, plan.target]);
              if (!patches.has(key)) {
                if (!loaded) {
                  await load('data/external/' + id + '.mp4');
                  loaded = true;
                }
                patches.set(key, await detect(j, plan.target));
              }
              const body = patches.get(key);
              if (body) patch = { body, index: -1 };
            }
            const result = tracker.apply(t, tracked, plan, patch);
            if (k === 'current' && j === i) {
              if (plan.target) extra.lookups++;
              if (result.found) extra.found++;
            }
            seq.push(result);
          }
          if (verify && k === 'current') {
            const actual = read(maskFile(id, mark, true));
            if (actual.id !== id || actual.i !== i || actual.rows.length !== seq.length)
              throw Error('Sai lượt chạy.');
            // Verify against inference on each masked video including the original
            // ID before the gap. A hint is not an ID match.
            const compact = (r) => r.visible.map((v) => [v.id, v.body.x, v.body.y]);
            for (const n of [i - 5, i, i + 1, i + 2]) {
              if (
                JSON.stringify(compact(actual.rows[n].tracked)) !== JSON.stringify(compact(seq[n]))
              )
                throw Error('Khác kết quả trình duyệt ' + id + ' ' + mark + ' ' + n);
            }
          }
          score(seq, boxes[id], i, marks[mark][k], a.visible.indexOf(hits[0]));
        }
        for (const [j, v] of rows[i].tracked.visible.entries()) {
          const hint = rows[i].hints[j];
          if (hint === hits[0].id) {
            if (inside(v.body, target.actor)) extra.correctHints++;
            else extra.wrongHints++;
          } else if (hint != null && inside(v.body, target.actor)) extra.wrongHints++;
        }
      }
    }
  });
  if (extra.eligible !== 28) throw Error('Sai tập đối chứng.');
  return { marks, extra };
}
if (import.meta.main) console.log(JSON.stringify(await audit(process.argv.includes('--verify'))));
