// Summarize full paired MCF runs without rerunning inference or pooling camera views.
import { readFile, writeFile } from 'node:fs/promises';
import { fallWindows, matchAlerts } from './mcf-labels.js';
import { summarizeClips } from './compare-external.js';

const two = (number) => String(number).padStart(2, '0');
const percent = (value, total) => (total ? ((100 * value) / total).toFixed(1) + '%' : '—');

export function summarizeCamera(rows, camera) {
  if (rows.length !== 24) throw new Error('Cần đủ 24 kịch bản cho mỗi camera.');
  let previous = 0,
    previousFP = 0,
    single = 0,
    singleFP = 0;
  const missed = [],
    gained = [],
    lost = [],
    extra = [],
    delays = [],
    cases = [];
  for (const [index, row] of rows.entries()) {
    const id = two(index + 1);
    const labels = fallWindows(index + 1, camera);
    if (
      row.id !== 'chute' + id + '-cam' + camera ||
      JSON.stringify(row.windows) !== JSON.stringify(labels) ||
      !row.singleTimed
    )
      throw new Error('Sai góc, thứ tự, nhãn hoặc thiếu lượt chấm một vùng ở kịch bản ' + id);
    const prior = matchAlerts(
      labels,
      row.priorEvents.map((e) => e.at),
    );
    const current = matchAlerts(
      labels,
      row.events.map((e) => e.at),
    );
    previousFP += prior.extra.length;
    single += row.singleTimed.tp;
    singleFP += row.singleTimed.fp;
    for (const at of current.extra) extra.push(id + '@' + at.toFixed(2));
    for (const [i, { end }] of labels.entries()) {
      const key = labels.length === 1 ? id : id + '.' + (i + 1);
      const before = prior.matches[i] !== null;
      const at = current.matches[i];
      cases.push({ key, start: labels[i].start, end, prior: prior.matches[i], at });
      if (before) previous++;
      if (at === null) {
        missed.push(key);
        if (before) lost.push(key);
      } else {
        delays.push(at - end);
        if (!before) gained.push(key);
      }
    }
  }
  delays.sort((a, b) => a - b);
  const tp = delays.length,
    fp = extra.length,
    fn = missed.length;
  const median = tp ? (delays[Math.floor((tp - 1) / 2)] + delays[Math.floor(tp / 2)]) / 2 : null;
  return {
    camera,
    cases,
    previous,
    previousFP,
    single,
    singleFP,
    tp,
    fp,
    fn,
    precision: percent(tp, tp + fp),
    recall: percent(tp, tp + fn),
    f1: percent(2 * tp, 2 * tp + fp + fn),
    median,
    missed,
    extra,
    gained,
    lost,
  };
}

export async function renderReport(results, external = []) {
  const html = await readFile(new URL('./report-template.html', import.meta.url), 'utf8');
  return html.replace('<!-- RESULTS -->', () =>
    JSON.stringify({ results, external }).replaceAll('<', '\\u003c'),
  );
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const cameras = args.filter((c) => c !== '--html' && c !== '--external');
  if (
    !cameras.length ||
    new Set(cameras).size !== cameras.length ||
    cameras.some((c) => !/^[1-8]$/.test(c))
  )
    throw new Error('Dùng npm run report:falls -- [--html] [--external] 1 2');
  const results = [];
  for (const id of cameras) {
    const name = 'runs/falls-v05-mcf-1-24-5' + (id === '1' ? '' : '-cam' + id) + '-zoom.json';
    const rows = JSON.parse(await readFile(name, 'utf8'));
    results.push(summarizeCamera(rows, Number(id)));
  }
  console.log(
    'Số lần khớp / báo thừa theo góc, 5 FPS, bật tìm xa. Độ trễ tính từ cuối khoảng ngã.',
  );
  const external = [];
  if (args.includes('--external')) {
    for (const [id, name] of [
      ['s1', 'UP-Fall · S1'],
      ['s10', 'UP-Fall · S10'],
      ['unidata', 'UniDataPro'],
    ]) {
      const clips = JSON.parse(await readFile('runs/external-v05-' + id + '.json', 'utf8'));
      // Do not embed individual external filenames, timings or observations in the HTML.
      const scores = summarizeClips(id, clips);
      external.push({ name, scores });
      console.log(name, '· Chấm theo clip');
      console.table(scores);
    }
  }
  if (args.includes('--html')) {
    const path = external.length
      ? 'runs/SafeVision-0.5-transfer.html'
      : 'runs/SafeVision-0.5-MCF.html';
    await writeFile(path, await renderReport(results, external));
    console.log('Đã lưu', path);
  }
  console.table(
    results.map((r) => ({
      Góc: r.camera,
      0.4: r.previous + ' / ' + r.previousFP,
      '0.5 một vùng': r.single + ' / ' + r.singleFP,
      0.5: r.tp + ' / ' + r.fp,
      'Bỏ sót': r.fn,
      Precision: r.precision,
      Recall: r.recall,
      F1: r.f1,
      'Trung vị (s)': r.median?.toFixed(2) ?? '—',
    })),
  );
  for (const r of results) {
    console.log('Camera', r.camera);
    for (const [label, list] of [
      ['Tìm thêm', r.gained],
      ['Mất so với 0.4', r.lost],
      ['Còn sót', r.missed],
      ['Báo thừa (clip@giây)', r.extra],
    ])
      console.log(' ', label, list.join(', ') || '—');
  }
}
