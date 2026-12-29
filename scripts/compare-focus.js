// Offline only. Emit event times and coarse localization counts, never landmarks.
import { build } from 'esbuild';
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { withApp } from './browser.js';
import { prepareRGB } from './urfd-input.js';
import { trials } from './compare-external.js';
import { regionAtSample } from './audit-pose-region.js';
import { summarizePairs } from './report-paired.js';
import { pairInputs } from './paired-upfall.js';

const times = [0.6, 1.2, 1.8, 2.4, 3, 4];
// Hand-labelled torso zones from experiments/v0.6-protocol.md. Scoring only.
const bounds = [
  [32, 37, 68, 72, 72, 72],
  [32, 36, 53, 66, 66, 66],
  [32, 32, 40, 68, 74, 74],
  [32, 36, 57, 73, 73, 73],
  [32, 35, 58, 72, 72, 72],
  [32, 47, 73, 73, 73, 73],
  [32, 51, 57, 57, 59, 66],
  [32, 66, 75, 75, 75, 75],
  [32, 58, 69, 69, 69, 69],
  [32, 58, 73, 73, 66, 65],
];

export function localize(subject, activity, positions, trace) {
  const y = bounds[(subject - 11) * 5 + activity - 1];
  if (
    ![11, 12].includes(subject) ||
    !Number.isInteger(activity) ||
    activity < 1 ||
    activity > 5 ||
    positions.length !== 6
  )
    throw Error('Sai mẫu kiểm tra vị trí.');
  const counts = { target: 0, right: 0, other: 0, missing: 0, switches: 0 };
  let previous;
  for (const [i, p] of positions.entries()) {
    if (p !== null && (!Number.isFinite(p?.x) || !Number.isFinite(p?.y)))
      throw Error('Thiếu vị trí.');
    const zone = !p
      ? 'missing'
      : p.x >= 0.32 && p.x <= 0.62 && Math.abs(p.y * 100 - y[i]) <= 13
        ? 'target'
        : regionAtSample(p, 1) === 'right'
          ? 'right'
          : 'other';
    trace?.push(zone);
    counts[zone]++;
    if ((previous === 'target' && zone === 'right') || (previous === 'right' && zone === 'target'))
      counts.switches++;
    previous = zone;
  }
  return counts;
}

export async function runner() {
  const { outputFiles } = await build({
    stdin: {
      contents: `
  import { analyze } from './src/browser/analyze.js';
  import { torso } from './src/core/fall.js';
  export async function measure({useFocus,refineFocus,times,reacquire,auditFrames}){
    const video=document.getElementById('movie');
    const frames=[];
    function inspectFrame(ctx){
      const {width,height}=ctx.canvas;
      const bytes=ctx.getImageData(0,0,width,height).data;
      let h=2166136261;
      for(let i=0;i<bytes.length;i++) h=Math.imul(h^bytes[i],16777619);
      frames.push(h>>>0);
    }
    const options={inspectFrame:auditFrames?inspectFrame:null,reacquire,useFocus,refineFocus,usePose:true,useZoom:true,useSecondary:true,rate:5};
    const alerts=[],positions=[];let found=0,samples=0,resets=0,multiple=0,elapsed=0,visible=0;
    for await(const s of analyze(video,options,()=>false)){
      if(times.includes(samples/5)){
        const p=torso(s.recoveredPoints??s.points,1);
        positions.push(p?{x:p.x,y:p.y}:null);
      }
      visible+=Number(s.hasBody);found+=Number(!!s.reacquired);
      multiple+=Number(s.candidateCount>=2);
      resets+=Number(s.targetReset);
      elapsed=s.elapsed;
      for(const e of s.events) if(e.kind==='fall')alerts.push({at:e.at,mode:e.mode});
      samples++;
    }
    return {frames:auditFrames?frames:undefined,found,samples,duration:video.duration,alerts,positions,visible,multiple,resets,elapsed};
  }`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'FocusTest',
    target: 'es2022',
  });
  return outputFiles[0].text;
}

export async function measureSet(
  clips,
  useFocus,
  out,
  refineFocus = true,
  reacquire = false,
  auditFrames = false,
) {
  await mkdir(out, { recursive: true });
  // Isolate FFmpeg output on each pass, even if a previous one was interrupted.
  const temp = await mkdtemp(out + '/rgb-');
  try {
    await measureClips(clips, useFocus, out, refineFocus, temp, reacquire, auditFrames);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

async function measureClips(clips, useFocus, out, refineFocus, temp, reacquire, auditFrames) {
  const content = await runner();
  await withApp(async ({ page, load }) => {
    await page.addScriptTag({ content });
    for (const { id, subject, activity, camera, fall, interval } of clips) {
      const urfd = /^(adl|fall)-/.test(id);
      await load(urfd ? prepareRGB('data/urfd', temp, id) : 'data/external/' + id + '.mp4');
      const audit = camera === 2 && fall;
      const { positions, ...run } = await page.evaluate(
        (options) => window.FocusTest.measure(options),
        { useFocus, refineFocus, reacquire, auditFrames, times: audit ? times : [] },
      );
      if ((!urfd && run.duration !== 10) || run.samples !== Math.ceil(5 * run.duration))
        throw Error('Thiếu mẫu hoặc sai độ dài.');
      if (audit) {
        const trace = [];
        run.zones = localize(subject, activity, positions, trace);
        if (auditFrames) run.trace = trace;
      }
      await writeFile(
        out + '/' + id + '.json',
        JSON.stringify({
          id,
          subject,
          activity,
          camera,
          fall,
          interval,
          useFocus,
          refineFocus,
          reacquire,
          ...run,
        }),
      );
      console.log(
        id,
        run.alerts.map((a) => a.mode + '@' + a.at).join(','),
        run.zones?.target ?? '-',
        run.resets,
      );
    }
  });
}

export function regression() {
  const clips = [...trials('s1'), ...trials('s10')];
  for (const [kind, n] of [
    ['fall', 30],
    ['adl', 40],
  ]) {
    for (let i = 1; i <= n; i++)
      clips.push({ id: kind + '-' + String(i).padStart(2, '0'), fall: kind === 'fall' });
  }
  return clips;
}

export function paired() {
  const clips = [];
  for (const camera of [2, 1])
    for (let a = 1; a <= 11; a++)
      for (const subject of [11, 12]) {
        const { files, ...clip } = pairInputs(subject, a)[camera - 1];
        clips.push(clip);
      }
  return clips;
}

if (import.meta.main) {
  const [mode, group = 'paired'] = process.argv.slice(2);
  const out = 'runs/focus/';
  if (['base', 'first', 'refined', 'repeat'].includes(mode)) {
    if (!['paired', 'regression'].includes(group)) throw Error('Chọn paired hoặc regression.');
    const clips = group === 'paired' ? paired() : regression();
    await measureSet(clips, mode !== 'base', out + mode, mode !== 'first');
  } else if (mode === 'report') {
    const groups =
      group === 'regression'
        ? ['base', 'first', 'refined']
        : ['base', 'first', 'refined', 'repeat'];
    if (!['paired', 'regression'].includes(group)) throw Error('Chọn paired hoặc regression.');
    const clips = group === 'paired' ? paired() : regression();
    const rows = [];
    for (const clip of clips) {
      const runs = {};
      for (const name of groups) {
        const r = JSON.parse(await readFile(out + name + '/' + clip.id + '.json', 'utf8'));
        if (
          r.id !== clip.id ||
          r.fall !== clip.fall ||
          r.useFocus !== (name !== 'base') ||
          (['refined', 'repeat'].includes(name) && !r.refineFocus) ||
          (name === 'first' && r.refineFocus) ||
          r.samples !== Math.ceil(5 * r.duration) ||
          !Array.isArray(r.alerts) ||
          r.alerts.some((a) => !(a.at >= 0 && a.at < r.duration && a.mode))
        )
          throw Error('Sai phiên đo ' + clip.id);
        runs[name] = r;
      }
      rows.push({ ...clip, runs });
    }
    if (group === 'regression') {
      for (const name of groups)
        for (const [source, pattern] of [
          ['S1', /^up-s1-/],
          ['S10', /^up-s10-/],
          ['URFD', /^(fall|adl)-/],
        ]) {
          const subset = rows.filter((c) => pattern.test(c.id));
          const n = { tp: 0, fn: 0, fp: 0, tn: 0, extras: 0 };
          for (const { runs, fall } of subset) {
            const count = runs[name].alerts.length;
            n[fall ? (count ? 'tp' : 'fn') : count ? 'fp' : 'tn']++;
            n.extras += Math.max(0, count - 1);
          }
          console.log(JSON.stringify({ name, source, ...n }));
        }
    } else {
      for (const name of groups) {
        const zones = { target: 0, right: 0, other: 0, missing: 0, switches: 0 };
        const variant = name === 'base' ? 'v05' : 'v06';
        const repeated = name === 'refined' || name === 'repeat';
        const input = rows.map(({ runs, ...clip }) => {
          if (clip.camera === 2 && clip.fall)
            for (const k of Object.keys(zones)) zones[k] += runs[name].zones[k];
          // Only the final variant is run twice. Never infer reproducibility from one pass.
          return {
            ...clip,
            runs: (repeated ? [runs.refined, runs.repeat] : [runs[name], runs[name]]).map((r) => ({
              ...r,
              [variant]: r.alerts,
            })),
          };
        });
        if (zones.target + zones.right + zones.missing + zones.other !== 60)
          throw Error('Thiếu mẫu vị trí.');
        const results = summarizePairs(input, variant, Number(name === 'repeat'));
        for (const view of results.views) {
          if (!repeated)
            for (const key of ['changedDecision', 'changedTimes', 'changedMode']) view[key] = null;
          const subset = rows.filter((c) => c.camera === view.camera);
          const positive = subset.filter((c) => c.fall);
          view.gained = positive.filter(
            (c) => !c.runs.base.alerts.length && c.runs[name].alerts.length,
          ).length;
          view.lost = positive.filter(
            (c) => c.runs.base.alerts.length && !c.runs[name].alerts.length,
          ).length;
          view.resets = subset.reduce((s, c) => s + c.runs[name].resets, 0);
        }
        console.log(JSON.stringify({ name, zones, ...results }));
      }
    }
  } else throw Error('Chọn base, first, refined, repeat hoặc report.');
}
