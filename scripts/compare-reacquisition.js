// Only local runs receive per-frame checksums. The public comparison has counts only.
import { readFile } from 'node:fs/promises';
import { paired, regression, measureSet } from './compare-focus.js';
import { summarizePairs } from './report-paired.js';

const groups = ['target', 'right', 'other', 'missing'];
const passes = ['v06', 'v07', 'repeat'];
export function compareTrace(before, after) {
  if (
    [before, after].some(
      (a) => !Array.isArray(a) || a.length !== 6 || a.some((k) => !groups.includes(k)),
    )
  )
    throw Error('Cần sáu nhãn vùng hợp lệ mỗi lượt.');
  const changes = {};
  for (let i = 0; i < before.length; i++) {
    const label = before[i] + '-' + after[i];
    changes[label] = (changes[label] ?? 0) + 1;
  }
  return changes;
}

function add(total, counts) {
  for (const [key, value] of Object.entries(counts)) total[key] = (total[key] ?? 0) + value;
}

export function compareSamples(a, b) {
  if (
    !Array.isArray(a.frames) ||
    !Array.isArray(b.frames) ||
    a.frames.length !== a.samples ||
    b.frames.length !== b.samples ||
    a.samples !== b.samples ||
    !a.samples ||
    a.id !== b.id ||
    [a, b].some((r) => r.frames.some((n) => !Number.isInteger(n) || n < 0 || n > 0xffffffff))
  )
    throw Error('Thiếu mẫu hoặc hai lượt không cùng đầu vào.');
  return a.frames.filter((n, i) => n !== b.frames[i]).length;
}

async function readPass(clips, pass) {
  const results = [];
  for (const c of clips) {
    const r = JSON.parse(await readFile('runs/v07/' + pass + '/' + c.id + '.json', 'utf8'));
    if (
      r.id !== c.id ||
      r.fall !== c.fall ||
      r.reacquire !== (pass !== 'v06') ||
      !r.useFocus ||
      !r.refineFocus ||
      r.samples !== Math.ceil(5 * r.duration) ||
      !Array.isArray(r.alerts) ||
      r.alerts.some((e) => !(e.at >= 0 && e.at < r.duration && e.mode))
    )
      throw Error('Sai cấu hình hoặc tệp ' + c.id);
    results.push(r);
  }
  return results;
}

async function report(clips, pairedSet) {
  const runs = [];
  for (const pass of passes.slice(0, pairedSet ? 3 : 2)) runs.push(await readPass(clips, pass));
  for (const [idx, rows] of runs.entries()) {
    const reference = runs[Math.max(0, idx - 1)];
    const out = {
      pass: passes[idx],
      samples: 0,
      changedFrames: 0,
      changedClips: 0,
      found: 0,
      resets: 0,
      changedAlerts: [],
    };
    for (const [i, r] of rows.entries()) {
      const old = reference[i],
        diff = compareSamples(old, r);
      out.samples += r.samples;
      out.changedFrames += diff;
      out.changedClips += Number(diff > 0);
      out.found += r.found;
      out.resets += r.resets;
      if (JSON.stringify(r.alerts) !== JSON.stringify(old.alerts))
        out.changedAlerts.push({ id: r.id, diff, old: old.alerts, now: r.alerts });
    }
    if (pairedSet) {
      const key = idx === 0 ? 'v06' : 'v07';
      const pairs = clips.map((c, i) => ({
        ...c,
        runs: (idx === 0 ? [rows, rows] : runs.slice(1)).map((a) => ({
          ...a[i],
          [key]: a[i].alerts,
        })),
      }));
      const score = summarizePairs(pairs, key, idx === 2 ? 1 : 0);
      out.views = score.views;
      out.pairs = score.pairs;
      if (!idx)
        for (const v of out.views) v.changedDecision = v.changedTimes = v.changedMode = null;
      out.zones = {};
      out.changes = {};
      for (const [i, c] of clips.entries())
        if (c.fall && c.camera === 2) {
          add(out.changes, compareTrace(reference[i].trace, rows[i].trace));
          add(out.zones, rows[i].zones);
        }
    } else {
      for (const [label, pattern] of [
        ['S1', /^up-s1-/],
        ['S10', /^up-s10-/],
        ['URFD', /^(fall|adl)-/],
      ]) {
        const counts = (out[label] = { tp: 0, fn: 0, fp: 0, tn: 0, extras: 0 });
        for (const r of rows.filter((r) => pattern.test(r.id))) {
          const n = r.alerts.length;
          counts[r.fall ? (n ? 'tp' : 'fn') : n ? 'fp' : 'tn']++;
          counts.extras += Math.max(0, n - 1);
        }
      }
    }
    console.log(JSON.stringify(out));
  }
}

if (import.meta.main) {
  const [pass, group = 'paired', part = '1', total = '1'] = process.argv.slice(2);
  const pa = group === 'paired',
    i = Number(part),
    n = Number(total);
  if (
    !['paired', 'regression', 'all'].includes(group) ||
    !Number.isInteger(i) ||
    !Number.isInteger(n) ||
    i < 1 ||
    i > n ||
    n > 16
  )
    throw Error('Chọn paired, regression hoặc all và số phần hợp lệ.');
  if (pass === 'report') {
    if (n !== 1 || group === 'all') throw Error('Chấm từng nhóm đầy đủ.');
    await report(pa ? paired() : regression(), pa);
  } else {
    if (!passes.includes(pass)) throw Error('Chọn v06, v07 hoặc repeat.');
    const clips = pa ? paired() : group === 'all' ? [...paired(), ...regression()] : regression();
    await measureSet(
      clips.filter((_, j) => j % n === i - 1),
      true,
      'runs/v07/' + pass,
      true,
      pass !== 'v06',
      true,
    );
  }
}
