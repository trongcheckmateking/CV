import { palette } from '../core/appearance.js';

export function torsoColor(ctx, b) {
  const h = ctx.canvas.height;
  const s = Math.max(5, Math.round(0.55 * b.length * h));
  const x = Math.round(b.x * h - s / 2),
    y = Math.round(b.y * h - s / 2);
  if (x < 0 || y < 0 || x + s > ctx.canvas.width || y + s > h) return;
  return palette(ctx.getImageData(x, y, s, s).data);
}
