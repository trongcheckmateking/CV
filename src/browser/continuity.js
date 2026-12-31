import { openLocalPose } from './pose.js';
import { projectCrop } from './recover.js';
import { posture } from '../core/posture.js';

// The subject may have dropped while hidden. Keep the real image in the
// crop, including the last row, and try a quarter turn if no pose is seen.
export function gapReader(source) {
  const { width, height } = source;
  const tile = document.createElement('canvas');
  const side = Math.max(1, Math.round(0.56 * Math.min(width, height)));
  tile.width = tile.height = side;
  const ctx = tile.getContext('2d', { willReadFrequently: true });
  const pos = (n, max) => Math.max(0, Math.min(max - side, Math.round(n * height - side / 2)));
  return async (p) => {
    const x = pos(p.x, width),
      y = pos(p.y + (p.up > 0 ? 1.4 * p.length : 0), height);
    const net = await openLocalPose();
    for (const turn of [false, true]) {
      ctx.save();
      ctx.translate(side / 2, side / 2);
      if (turn) ctx.rotate(Math.PI / 2);
      ctx.drawImage(source, x, y, side, side, -side / 2, -side / 2, side, side);
      ctx.restore();
      const detected = net.detect(tile).landmarks[0];
      const mapped = turn ? detected?.map((q) => ({ ...q, x: q.y, y: 1 - q.x })) : detected;
      const points = projectCrop(mapped, { x, y, side }, width, height);
      const body = posture(points, width / height);
      if (
        body &&
        [body.shoulder, body.hip].every(
          (q) => q.x >= 0 && q.y >= 0 && q.x <= width / height && q.y <= 1,
        ) &&
        Math.abs(body.x - p.x) < Math.max(0.08, p.length)
      )
        return { body, points };
    }
  };
}
