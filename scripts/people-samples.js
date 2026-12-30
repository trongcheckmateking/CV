// Extend the old measurements only where the first pass discarded poses or a
// crop is needed. The browser receives observations, never activity labels.
import { readFileSync, existsSync, mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { build } from 'esbuild';
import { withApp } from './browser.js';
import { jobs, nameOf, pathOf } from './knee-samples.js';
import { seatJobs } from './seat-samples.js';
import { validate } from './report-knee.js';
import { prepareRGB } from './urfd-input.js';
import { searchPerson } from '../src/core/people-search.js';

export const folder = 'runs/v12/observations/';
export const groups = ['prior', 'new', 'unseen', 'dev', 'exercise', 'squat', 'fitness'];
const missing = new Set(['s6-a9', 's7-a1', 's7-a4', 's7-a5', 's7-a6', 's7-a7', 's7-a8', 's8-a9']);
export function* originals(set) {
  if (!groups.includes(set)) throw Error('Sai nhóm.');
  const extra = ['unseen', 'fitness'].includes(set);
  for (const job of extra ? seatJobs(set) : jobs(set)) {
    const name = nameOf(job);
    if (set === 'new' && missing.has(name)) continue;
    const path = extra ? 'runs/v11/' + set + '/' + name + '.json' : pathOf(set, job);
    const records = JSON.parse(readFileSync(path, 'utf8'));
    validate(set, job, records, [5]);
    yield* records;
  }
}
export function sparse(row) {
  const { body, crop, candidates, motion, shape } = row;
  const redo = candidates > 1 || (candidates === 1 && (!body || crop));
  if (!redo && !searchPerson(body ? [body] : [], motion, shape)) return;
  return { body, crop, candidates, motion, shape, redo };
}
export function source(id, tmp) {
  if (id.startsWith('up-')) return 'data/external/' + id + '.mp4';
  if (id.startsWith('squat-')) return 'data/squat/' + id.slice(6) + '.mp4';
  if (id.startsWith('chute')) return 'data/mcf/' + id + '.mp4';
  return prepareRGB('data/urfd', tmp, id);
}
export function save(file, data) {
  writeFileSync(file + '.tmp', JSON.stringify(data));
  renameSync(file + '.tmp', file);
}

async function collect(records) {
  const { outputFiles } = await build({
    stdin: {
      contents: `
 import {seekStable} from './src/browser/video.js';
 import {posture} from './src/core/posture.js';
 import {openPose} from './src/browser/pose.js';
 import {personReader} from './src/browser/people-search.js';
 import {searchPerson} from './src/core/people-search.js';
 export async function extend(sparseRows){
  const v=document.getElementById('movie'),raw=document.createElement('canvas');
  const scale=Math.min(1,896/v.videoWidth,768/v.videoHeight);
  raw.width=Math.round(v.videoWidth*scale);raw.height=Math.round(v.videoHeight*scale);
  const ctx=raw.getContext('2d',{willReadFrequently:true}),read=personReader(raw),out={};
  for (const [key,r] of Object.entries(sparseRows)){
   await seekStable(v,Number(key)/5);
   ctx.drawImage(v,0,0,raw.width,raw.height);
   const bodies=r.redo?(await openPose(true)).detect(raw).landmarks.map(p=>posture(p,raw.width/raw.height)).filter(Boolean):r.candidates?[r.body]:[];
   if(bodies.length!==r.candidates) throw Error('Số tư thế khác quan sát gốc ở mẫu '+key);
   if(r.body&&r.crop)bodies.push(r.body);
   const area=searchPerson(bodies,r.motion,r.shape);
   const found=area?await read(area,bodies):null;
   out[key]={bodies,searched:!!area,local:found?.body??null};
  }
  return out;
 }`,
      resolveDir: process.cwd(),
    },
    write: false,
    bundle: true,
    format: 'iife',
    globalName: 'PeopleStudy',
  });
  mkdirSync(folder, { recursive: true });
  const tmp = await mkdtemp(folder + 'work-');
  try {
    await withApp(async ({ page, load }) => {
      await page.addScriptTag({ content: outputFiles[0].text });
      for (const { id, rows } of records) {
        const path = folder + id + '.json';
        if (existsSync(path)) continue;
        const todo = {};
        for (const [i, row] of rows.entries()) {
          const q = sparse(row);
          if (q) todo[i] = q;
        }
        const count = Object.keys(todo).length;
        let frames = {};
        if (count) {
          await load(source(id, tmp));
          try {
            frames = await page.evaluate((x) => window.PeopleStudy.extend(x), todo);
          } catch (e) {
            console.error(id, e.message);
            process.exitCode = 1;
            continue;
          }
        }
        save(path, { id, samples: rows.length, frames });
        console.log(id, count);
      }
    });
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}
if (import.meta.main) {
  const [part = '1', total = '1'] = process.argv.slice(2);
  const i = Number(part),
    n = Number(total);
  if (!Number.isInteger(i) || !Number.isInteger(n) || i < 1 || i > n || n > 459)
    throw Error('Sai phần.');
  const rows = groups.flatMap((s) => [...originals(s)]);
  const priority = (r) =>
    r.camera === 2 && r.activity === 5 ? 0 : r.camera === 2 && r.activity === 8 ? 1 : 2;
  rows.sort((a, b) => priority(a) - priority(b));
  await collect(rows.filter((_, k) => k % n === i - 1));
}
