import { torso } from '../core/fall.js';
import { mapPatch, searchRegion, validRecovery } from '../core/reacquire.js';
import { openLocalPose } from './pose.js';

export function patchReader(source) {
  const { width, height } = source,
    aspect = width / height;
  const tile = document.createElement('canvas');
  const ctx = tile.getContext('2d', { willReadFrequently: true });
  return async (focus, t, rejected, shapes, motion) => {
    const area = searchRegion(focus, t, rejected, shapes, motion);
    if (!area) return;
    const engine = await openLocalPose();
    for (const [ratio, turn] of [
      [0.56, 0],
      [0.56, -1],
      [0.72, 0],
      [0.56, 1],
    ]) {
      const side = Math.max(1, Math.round(ratio * Math.min(width, height)));
      if (tile.width !== side || tile.height !== side) tile.width = tile.height = side;
      ctx.resetTransform();
      ctx.clearRect(0, 0, side, side);
      ctx.translate(side / 2, side / 2);
      ctx.rotate((turn * Math.PI) / 2);
      ctx.translate(-area.x * height, -area.y * height);
      ctx.drawImage(source, 0, 0);
      const points = engine.detect(tile).landmarks[0];
      if (!points) continue;
      const projected = mapPatch(points, area, side / height, turn, aspect);
      const b = torso(projected, aspect);
      if (validRecovery(area, b, aspect)) return projected;
    }
  };
}
