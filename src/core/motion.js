// Compare small, unannotated video samples. Only the previous tile is retained.
export const motionWidth = 96;
export const motionHeight = 72;
const pixels = motionWidth * motionHeight;

function quantile(counts, rank) {
  for (let i = 0; i < counts.length; i++) {
    rank -= counts[i];
    if (rank <= 0) return (i + 0.5) / counts.length;
  }
  return 1;
}

export function motionRegion(previous, current, aspect) {
  if (previous.length !== pixels * 4 || current.length !== pixels * 4)
    throw new RangeError('Expected two 96 × 72 RGBA tiles');
  const rows = new Uint16Array(motionHeight);
  const cols = new Uint16Array(motionWidth);
  let count = 0,
    sumX = 0,
    sumY = 0;
  for (let i = 0; i < pixels; i++) {
    const j = 4 * i;
    const delta =
      Math.abs(previous[j] - current[j]) +
      Math.abs(previous[j + 1] - current[j + 1]) +
      Math.abs(previous[j + 2] - current[j + 2]);
    if (delta <= 85) continue;
    const x = i % motionWidth,
      y = Math.floor(i / motionWidth);
    rows[y]++;
    cols[x]++;
    sumX += x + 0.5;
    sumY += y + 0.5;
    count++;
  }
  // Ignore sensor noise, cuts, global lighting changes and widely scattered motion.
  if (count < 0.008 * pixels || count > 0.28 * pixels) return null;
  const top = quantile(rows, count * 0.1);
  const span = quantile(cols, count * 0.9) - quantile(cols, count * 0.1);
  if (span > 0.6 || quantile(rows, count * 0.9) - top > 0.72) return null;
  return {
    x: (sumX / count / motionWidth) * aspect,
    y: sumY / count / motionHeight,
    top,
    share: count / pixels,
  };
}
