import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { build } from 'esbuild';
import { withApp } from './browser.js';
import { descentTarget } from '../src/core/axis-return.js';
import { groups, originals, source, save } from './people-samples.js';
import { manifest } from './people-study.js';
import { additional, later } from './edge-study.js';
import { historic } from './report-recovery.js';

export const known = [...groups, 't2', 't3', ...later];
const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
export const cache = (id) => 'runs/v15/extra/' + id + '.json';
export function records(group, run) {
  if (groups.includes(group)) return Array.from(originals(group), (r) => historic(r, run));
  if (!known.includes(group) && !['third', 'margin'].includes(group)) throw Error('Sai nhóm.');
  const set = ['t2', 't3'].includes(group) ? manifest(Number(group[1])) : additional(group);
  return set.clips.map(({ files, ...label }) => {
    const data = read('runs/v12/direct/' + label.id + '.json');
    if (data.id !== label.id || data.rows.length !== 50 || !Array.isArray(data.live))
      throw Error('Sai dữ liệu.');
    return run({ ...label, rate: 5, duration: 10 }, data.rows, data.live);
  });
}

export function targets(rows) {
  const out = {};
  for (const [i, row] of rows.entries()) {
    const target = descentTarget(row, rows[i - 1]?.shape, 0.2);
    if (target) out[i] = { target, bodies: row.bodies };
  }
  return out;
}

async function collect(jobs) {
  const { outputFiles } = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `
import {descentReader} from './src/browser/descent.js';
import {seekStable} from './src/browser/video.js';
export async function collect(requests) {
 const video=document.getElementById('movie'),raw=document.createElement('canvas');
 const scale=Math.min(1,896/video.videoWidth,768/video.videoHeight);
 raw.width=Math.round(video.videoWidth*scale);raw.height=Math.round(video.videoHeight*scale);
 const ctx=raw.getContext('2d',{willReadFrequently:true}),read=descentReader(raw),out={};
 for(const [i,{target,bodies}] of Object.entries(requests)){
   await seekStable(video,+i/5);
   ctx.drawImage(video,0,0,raw.width,raw.height);
   out[i]=await read(target,bodies);
 }
 return out;
}`,
    },
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'Extra',
  });
  mkdirSync('runs/v15/extra', { recursive: true });
  const tmp = await mkdtemp('runs/v15/work-');
  try {
    await withApp(async ({ page, load }) => {
      await page.addScriptTag({ content: outputFiles[0].text });
      for (const { id, requests } of jobs) {
        if (existsSync(cache(id))) continue;
        await load(source(id, tmp));
        const found = await page.evaluate((q) => window.Extra.collect(q), requests);
        save(cache(id), { id, requests, found });
      }
    });
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}
if (import.meta.main) {
  const [action = 'list', ...args] = process.argv.slice(2);
  const jobs = [];
  for (const k of args.length ? args : known) {
    const set = records(k, ({ id }, rows) => ({ id, requests: targets(rows) })).filter(
      (r) => Object.keys(r.requests).length,
    );
    console.log(
      k,
      set.length,
      set.reduce((n, j) => n + Object.keys(j.requests).length, 0),
    );
    jobs.push(...set);
  }
  if (action === 'capture') await collect(jobs);
  else if (action !== 'list') throw Error('Chọn list hoặc capture.');
}
