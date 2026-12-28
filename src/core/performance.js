export const rates = [3, 5, 8];
export function percentile(values, p) {
  if (!values.length) return 0;
  const ordered = [...values].sort((a, b) => a - b);
  return ordered[Math.max(0, Math.ceil(p * ordered.length) - 1)];
}
export function summarize(rate, samples, seconds, elapsed) {
  const avg = (key) => samples.reduce((sum, s) => sum + s[key], 0) / Math.max(1, samples.length);
  return {
    rate,
    samples: samples.length,
    seconds,
    elapsed,
    loadMs: samples[0]?.loadMs ?? 0,
    speed: seconds / Math.max(0.001, elapsed),
    fps: samples.length / Math.max(0.001, elapsed),
    decode: avg('decode'),
    pose: avg('pose'),
    detect: avg('detect'),
    p95: percentile(
      samples.map((s) => s.frame),
      0.95,
    ),
  };
}
export function compareRuns(runs) {
  return rates.map((rate) => {
    const group = runs.filter((r) => r.rate === rate);
    if (group.length !== 3) throw Error('Thiếu lượt đo ở ' + rate + ' FPS.');
    const median = (key) =>
      percentile(
        group.map((r) => r[key]),
        0.5,
      );
    return {
      rate,
      speed: median('speed'),
      fps: median('fps'),
      decode: median('decode'),
      pose: median('pose'),
      detect: median('detect'),
      p95: median('p95'),
      slowest: Math.max(...group.map((r) => r.elapsed)),
    };
  });
}
