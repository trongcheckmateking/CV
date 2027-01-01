// Estimate the white point on the 48×32 cadence preview. Avoid amplifying
// already bright images and changes in gain caused by a few bright pixels.
export function exposureGain(rgba) {
  const counts = new Uint32Array(256);
  for (let i = 0; i < rgba.length; i += 4) counts[(rgba[i] + 2 * rgba[i + 1] + rgba[i + 2]) >> 2]++;
  let left = (rgba.length * 0.02) / 4;
  for (let y = 255; y >= 0; y--) {
    left -= counts[y];
    if (left <= 0) return y >= 100 ? 1 : Math.min(4.5, 1 + (100 - y) / 15);
  }
  return 1;
}
export function brighten(rgba, gain) {
  const lut = new Uint8ClampedArray(256);
  for (let n = 0; n < 256; n++) lut[n] = n * gain;
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] = lut[rgba[i]];
    rgba[i + 1] = lut[rgba[i + 1]];
    rgba[i + 2] = lut[rgba[i + 2]];
  }
}
