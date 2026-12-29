// Evaluation only. Ground truth from Auvinet et al., TR 1350, Fig. 3 and
// pp. 17–22, with the Nov 2025 erratum (notably scenarios 2, 7, 8, 14, 18).
// https://www.iro.umontreal.ca/~labimage/Dataset/
// Each row: delays for cameras 1–8, reference camera (one-based), then
// falling intervals (position code 2) in the reference camera's 120 Hz AVI.
// The erratum also corrects the fifth camera's delay for scenario 5 to 18.
const labels = [
  [[3, 3, 8, 4, 23, 6, 6, 0], 8, [1080, 1108]],
  [[25, 40, 0, 16, 18, 33, 33, 6], 4, [395, 425]],
  [[12, 16, 8, 16, 35, 20, 20, 0], 8, [591, 625]],
  [[72, 79, 78, 0, 68, 82, 83, 56], 6, [288, 314], [601, 638]],
  [[17, 24, 5, 11, 18, 26, 28, 0], 8, [311, 336]],
  [[0, 100, 106, 90, 89, 103, 104, 89], 1, [583, 629]],
  [[28, 14, 16, 0, 1, 17, 18, 20], 6, [491, 520]],
  [[92, 79, 0, 81, 64, 81, 82, 56], 4, [351, 380]],
  [[18, 9, 1, 19, 13, 11, 12, 0], 8, [628, 651]],
  [[14, 15, 19, 33, 12, 17, 19, 0], 8, [512, 530]],
  [[23, 4, 20, 14, 0, 6, 7, 12], 7, [464, 489]],
  [[21, 6, 13, 8, 0, 3, 7, 0], 8, [605, 653]],
  [[16, 33, 0, 7, 27, 27, 36, 13], 4, [823, 863]],
  [[49, 36, 38, 0, 29, 29, 7, 14], 6, [1020, 1060]],
  [[15, 19, 19, 15, 34, 40, 23, 0], 8, [755, 787]],
  [[23, 29, 0, 2, 12, 9, 3, 3], 4, [891, 940]],
  [[21, 26, 15, 0, 10, 0, 29, 18], 6, [730, 770]],
  [[99, 105, 86, 0, 84, 108, 109, 77], 6, [685, 710]],
  [[19, 27, 16, 19, 5, 29, 0, 20], 7, [499, 600]],
  [[25, 9, 3, 10, 10, 4, 5, 0], 8, [545, 672]],
  [[20, 30, 22, 3, 8, 33, 32, 0], 8, [864, 901]],
  [[0, 46, 51, 41, 53, 46, 47, 34], 1, [767, 808]],
  [[31, 52, 52, 45, 54, 60, 50, 0], 8],
  [[3, 36, 7, 0, 37, 10, 33, 1], 4],
];

export function fallWindows(scenario, camera) {
  if (
    !Number.isInteger(scenario) ||
    !labels[scenario - 1] ||
    !Number.isInteger(camera) ||
    camera < 1 ||
    camera > 8
  )
    throw new RangeError('Unknown MCF scenario or camera');
  const [delays, reference, ...intervals] = labels[scenario - 1];
  const offset = delays[camera - 1] - delays[reference - 1];
  return intervals.map(([start, end]) => ({
    start: (start + offset) / 120,
    end: (end + offset) / 120,
  }));
}

// Fixed tolerance at all rates. Allow one 5 Hz sample early for quantization
// and up to 1.5 s after landing to confirm posture. Never match twice.
export function matchAlerts(windows, alerts) {
  const matches = windows.map(() => null);
  const extra = [];
  for (const at of alerts) {
    if (!Number.isFinite(at)) throw new TypeError('Expected an alert time in seconds');
    const i = windows.findIndex(
      (w, k) => matches[k] === null && at >= w.start - 0.2 && at <= w.end + 1.5,
    );
    if (i < 0) extra.push(at);
    else matches[i] = at;
  }
  return { matches, extra };
}

export function scoreAlerts(windows, alerts) {
  const { matches, extra } = matchAlerts(windows, alerts);
  const fn = matches.filter((t) => t === null).length;
  return { tp: windows.length - fn, fp: extra.length, fn };
}
