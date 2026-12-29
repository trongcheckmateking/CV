import { torso } from '../core/fall.js';

// The motion centroid uses frame height for both axes. Keep the full square
// inside the source, including when the person is close to the image border.
export function cropWindow(width, height, region) {
  const side = Math.max(1, Math.round(0.68 * Math.min(width, height)));
  const offset = (v, max) => Math.max(0, Math.min(max - side, Math.round(v * height - side / 2)));
  return { x: offset(region.x, width), y: offset(region.y, height), side };
}

export function projectCrop(points, rect, width, height) {
  return points?.map((p) => ({
    ...p,
    x: (p.x * rect.side + rect.x) / width,
    y: (p.y * rect.side + rect.y) / height,
    z: (p.z * rect.side) / width,
  }));
}

export function makeRecovery(source) {
  const { width, height } = source;
  const crop = document.createElement('canvas');
  const ctx = crop.getContext('2d', { willReadFrequently: true });
  return (engine, region, points, guided = false) => {
    if (!region || (!guided && region.share >= 0.055) || torso(points, width / height)) return;
    const rect = cropWindow(width, height, region);
    const { x, y, side } = rect;
    if (crop.width !== side || crop.height !== side) crop.width = crop.height = side;
    ctx.drawImage(source, x, y, side, side, 0, 0, side, side);
    const poses = engine.detect(crop).landmarks;
    return nearestCrop(
      guided ? poses : poses.slice(0, 1),
      rect,
      width,
      height,
      region,
      guided ? 0.16 : 0.22,
    );
  };
}

export function nearestCrop(poses, rect, width, height, region, radius) {
  let best;
  for (const points of poses) {
    const mapped = projectCrop(points, rect, width, height);
    const b = torso(mapped, width / height);
    if (!b) continue;
    const d = Math.hypot(b.x - region.x, b.y - region.y);
    if (d < radius) {
      radius = d;
      best = mapped;
    }
  }
  return best;
}
