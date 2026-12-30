import { openLocalPose } from './pose.js';
import { cropWindow, projectCrop } from './recover.js';
import { posture } from '../core/posture.js';
import { distinctPerson } from '../core/people-search.js';

// At most one extra inference per sample, reusing the recovery engine.
export function personReader(source) {
  const { width, height } = source;
  const tile = document.createElement('canvas');
  const ctx = tile.getContext('2d', { willReadFrequently: true });
  return async (area, bodies) => {
    const rect = cropWindow(width, height, area);
    const { x, y, side } = rect;
    if (tile.width !== side || tile.height !== side) tile.width = tile.height = side;
    ctx.drawImage(source, x, y, side, side, 0, 0, side, side);
    const net = await openLocalPose();
    const points = projectCrop(net.detect(tile).landmarks[0], rect, width, height);
    const body = posture(points, width / height);
    if (distinctPerson(body, area, bodies, width / height)) return { body, points };
  };
}
