// Secondary, exploratory endpoints. No changes to the locked 28-case test.
import { readFileSync } from 'node:fs';
import { additional, masked, maskFile, references } from './edge-study.js';
import { inside, outcome } from './audit-recovery.js';
import { referenceIndices } from './audit-people.js';
const read = (f) => JSON.parse(readFileSync(f, 'utf8'));

function summarize(clips, boxes) {
  const counts = () => ({
    same: 0,
    changed: 0,
    missing: 0,
    switched: 0,
    allThree: 0,
    anySwitch: 0,
    anySame: 0,
  });
  const base = counts(),
    current = counts();
  let eligible = 0,
    early = 0,
    noStart = 0,
    stillSeen = 0;
  for (const [id, refs] of Object.entries(clips)) {
    for (const [mark, { i }] of refs.entries()) {
      if (i < 5) {
        early++;
        continue;
      }
      const run = (useEdge) => {
        const d = read(maskFile(id, mark, useEdge));
        if (d.id !== id || d.i !== i || d.rows.length !== i + 3) throw Error('Sai lượt chạy.');
        return d.rows.map((q) => q.tracked);
      };
      const label = (j) => {
        const box = boxes[id][j];
        if (box.i !== j) throw Error('Sai nhãn cục bộ.');
        return box;
      };
      const before = run(false),
        after = run(true);
      const hit = (r, j) => r.visible.filter((v) => inside(v.body, label(j).actor));
      if (before[i - 5].ambiguous || hit(before[i - 5], i - 5).length !== 1) {
        noStart++;
        continue;
      }
      if (before.slice(i - 4, i).some((r, j) => hit(r, i - 4 + j).length)) {
        stillSeen++;
        continue;
      }
      eligible++;
      for (const [rows, s] of [
        [before, base],
        [after, current],
      ]) {
        const start = hit(rows[i - 5], i - 5);
        if (start.length !== 1) throw Error('Thay đổi số người trước che.');
        const seq = rows.slice(i).map((r, n) => outcome(r, start[0].id, label(i + n)));
        s[seq[0]]++;
        s.allThree += Number(seq.every((v) => v === 'same'));
        s.anySame += Number(seq.includes('same'));
        s.anySwitch += Number(seq.includes('switched'));
      }
    }
  }
  return { eligible, early, noStart, stillSeen, base, current };
}

const extra = Object.fromEntries(
  ['later2', 'later3']
    .flatMap((k) => additional(k).clips)
    .filter((c) => c.activity === 5 && c.camera === 2)
    .map((c) => [c.id, referenceIndices(c.interval, 2).map((i) => ({ i }))]),
);
if (Object.keys(extra).length !== 4) throw Error('Cần đủ bốn video của nhóm B.');
const action = process.argv[2];
if (action === 'live' || action === 'mask') {
  for (const mark of [0, 1, 2]) await masked(mark, action === 'live', extra);
} else if (!action) {
  console.log(
    JSON.stringify({
      development: summarize(references(), read('runs/v14/boxes.json')),
      extra: summarize(extra, read('runs/v14/extra-boxes.json')),
    }),
  );
} else throw Error('Dùng mask, live hoặc bỏ trống để chấm.');
