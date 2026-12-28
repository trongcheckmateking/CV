import { benchmark } from '../browser/benchmark.js';

const byId = (id) => document.getElementById(id);
let report;
export function clearMeasure() {
  report = undefined;
  byId('results').hidden = true;
  byId('benchState').hidden = true;
  byId('benchBar').hidden = true;
}

export async function measure(video, options, stopped) {
  clearMeasure();
  const state = byId('benchState'),
    bar = byId('benchBar');
  state.hidden = bar.hidden = false;
  bar.value = 0;
  state.textContent = 'Đang khởi động mô hình…';
  try {
    report = await benchmark(video, options, stopped, (run, rate, ratio) => {
      state.textContent =
        'Lượt ' + run + '/9 · ' + rate + ' FPS · ' + Math.round(ratio * 100) + '%';
      bar.value = run - 1 + ratio;
    });
    if (!report) {
      state.textContent = 'Đã dừng đo.';
      return;
    }
    const rows = byId('benchRows');
    rows.replaceChildren();
    for (const item of report.summary) {
      const row = document.createElement('tr');
      for (const text of [
        item.rate + ' FPS',
        item.speed.toFixed(2) + '×',
        item.p95.toFixed(0) + ' ms',
      ]) {
        const cell = document.createElement('td');
        cell.textContent = text;
        row.appendChild(cell);
      }
      rows.appendChild(row);
    }
    state.textContent = 'Đã đo ' + report.limit.toFixed(1) + ' giây · Trung vị 3 lượt';
    byId('benchLegend').textContent =
      '1× là xử lý kịp tốc độ phát. P95 là mốc mà 95% mẫu xử lý xong trong thời gian đó. Các lượt đo bỏ qua thời gian nạp mô hình.';
    byId('results').hidden = false;
  } catch (e) {
    state.textContent = e.message;
    console.error(e);
  } finally {
    bar.hidden = true;
  }
}
byId('exportBench').onclick = () => {
  if (!report) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }),
  );
  a.download = 'SafeVision-benchmark-' + Date.now() + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
};
