// Evaluation only. Ground truth from Auvinet et al., TR 1350, Fig. 3 and
// pp. 17–22, with the Nov 2025 erratum (notably scenarios 2, 7, 8, 14, 18).
// https://www.iro.umontreal.ca/~labimage/Dataset/
// Each row: cam1 delay, cam2 delay, reference camera delay, falling intervals
// (position code 2) in the reference camera's original 120 Hz AVI timeline.
const labels = [
  [3, 3, 0, [1080, 1108]],
  [25, 40, 16, [395, 425]],
  [12, 16, 0, [591, 625]],
  [72, 79, 82, [288, 314], [601, 638]],
  [17, 24, 0, [311, 336]],
  [0, 100, 0, [583, 629]],
  [28, 14, 17, [491, 520]],
  [92, 79, 81, [351, 380]],
  [18, 9, 0, [628, 651]],
  [14, 15, 0, [512, 530]],
  [23, 4, 7, [464, 489]],
  [21, 6, 0, [605, 653]],
  [16, 33, 7, [823, 863]],
  [49, 36, 29, [1020, 1060]],
  [15, 19, 0, [755, 787]],
  [23, 29, 2, [891, 940]],
  [21, 26, 0, [730, 770]],
  [99, 105, 108, [685, 710]],
  [19, 27, 0, [499, 600]],
  [25, 9, 0, [545, 672]],
  [20, 30, 0, [864, 901]],
  [0, 46, 0, [767, 808]],
  [31, 52, 0],
  [3, 36, 0],
];

export function fallWindows(scenario, camera) {
  if (!Number.isInteger(scenario) || !labels[scenario - 1] || ![1, 2].includes(camera))
    throw new RangeError('Unknown MCF scenario or camera');
  const row = labels[scenario - 1];
  const offset = row[camera - 1] - row[2];
  return row.slice(3).map(([start, end]) => ({
    start: (start + offset) / 120,
    end: (end + offset) / 120,
  }));
}

// Fixed tolerance at all rates. Allow one 5 Hz sample early for quantization
// and up to 1.5 s after landing to confirm posture. Never match twice.
export function scoreAlerts(windows, alerts) {
  const pending = [...windows];
  let fp = 0;
  for (const at of alerts) {
    if (!Number.isFinite(at)) throw new TypeError('Expected an alert time in seconds');
    const i = pending.findIndex((w) => at >= w.start - 0.2 && at <= w.end + 1.5);
    if (i < 0) fp++;
    else pending.splice(i, 1);
  }
  return { tp: windows.length - pending.length, fp, fn: pending.length };
}
