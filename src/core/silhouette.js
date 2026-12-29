import { motionWidth as width, motionHeight as height } from './motion.js';

const size = width * height;
const minimum = size * 0.004;

// Compare with the fixed view, not the preceding frame. The person must still
// have a measurable shape after movement stops. No pixels leave this module.
export function silhouette(reference, current, aspect) {
  return foregroundRegions(reference, current, aspect).shape;
}

// Keep the two largest disjoint components from a single pass. A person
// leaving the reference position can leave a large, persistent outline.
export function foregroundRegions(reference, current, aspect) {
  if (
    reference.length !== size * 4 ||
    current.length !== size * 4 ||
    !Number.isFinite(aspect) ||
    aspect <= 0
  )
    throw new RangeError('Expected 96 × 72 RGBA tiles and a positive aspect ratio');
  const mask = new Uint8Array(size);
  let changed = 0;
  for (let i = 0; i < size; i++) {
    const k = i * 4;
    const delta =
      Math.abs(reference[k] - current[k]) +
      Math.abs(reference[k + 1] - current[k + 1]) +
      Math.abs(reference[k + 2] - current[k + 2]);
    if (delta > 125) {
      mask[i] = 1;
      changed++;
    }
  }
  if (changed < minimum || changed > size * 0.3) return { shape: null, secondary: null };

  // Components can bridge one missing row or column (e.g. a belt or a seam).
  const queue = new Uint16Array(size);
  let shape = null,
    secondary = null;
  for (let i = 0; i < size; i++) {
    if (!mask[i]) continue;
    queue[0] = i;
    mask[i] = 0;
    let n = 1,
      sx = 0,
      sy = 0,
      sxx = 0,
      sxy = 0,
      syy = 0;
    for (let j = 0; j < n; j++) {
      const cell = queue[j],
        col = cell % width,
        row = Math.floor(cell / width);
      const x = ((col + 0.5) * aspect) / width,
        y = (row + 0.5) / height;
      sx += x;
      sy += y;
      sxx += x * x;
      sxy += x * y;
      syy += y * y;
      for (let u = Math.max(row - 2, 0); u <= Math.min(height - 1, row + 2); u++) {
        for (let v = Math.max(col - 2, 0); v <= Math.min(width - 1, col + 2); v++) {
          const next = u * width + v;
          if (mask[next]) {
            mask[next] = 0;
            queue[n++] = next;
          }
        }
      }
    }
    if (n < minimum || (secondary && n / size <= secondary.share)) continue;
    // Principal axes of the foreground in frame-height units. Orientation is
    // measured from vertical, modulo 180 degrees. The axis has no head or tail.
    const x = sx / n,
      y = sy / n;
    const xx = sxx / n - x * x,
      yy = syy / n - y * y,
      xy = sxy / n - x * y;
    const gap = Math.hypot(xx - yy, 2 * xy);
    const major = Math.sqrt(Math.max(0, (xx + yy + gap) / 2));
    const minor = Math.sqrt(Math.max(0, (xx + yy - gap) / 2));
    const component = {
      x,
      y,
      angle: (Math.atan2(2 * xy, yy - xx) * 90) / Math.PI,
      length: 4 * major,
      elongation: major / Math.max(minor, 0.001),
      share: n / size,
    };
    if (!shape || component.share > shape.share) {
      secondary = shape;
      shape = component;
    } else secondary = component;
  }
  return { shape, secondary };
}
