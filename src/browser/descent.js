import { openLocalPose } from './pose.js';
import { projectCrop } from './recover.js';
import { posture } from '../core/posture.js';
import { distinctPerson } from '../core/people-search.js';

export function descentReader(source) {
  const { width, height } = source;
  const side = Math.max(1, Math.round(0.62 * Math.min(width, height)));
  const pos = (u, n) => Math.max(0, Math.min(n - side, Math.round(u * height - side / 2)));
  const tile = document.createElement('canvas');
  tile.width = tile.height = side;
  const ctx = tile.getContext('2d', { willReadFrequently: true });
  return async (target, bodies) => {
    const x = pos(target.x, width),
      y = pos(target.y, height);
    ctx.drawImage(source, x, y, side, side, 0, 0, side, side);
    const net = await openLocalPose();
    const points = projectCrop(net.detect(tile).landmarks[0], { x, y, side }, width, height);
    const b = posture(points, width / height);
    return b?.up > 0.8 && distinctPerson(b, target, bodies, width / height) ? b : null;
  };
}
