import { distance } from './people-search.js';

const eps = 1e-6;
function vertical(p) {
  return p && Math.abs(p.angle) < 25 && p.elongation >= 2 && p.share >= 0.012;
}

// Request one tighter view of unexplained motion. Do not inject a new
// observation into either the base tracker or the display ID history.
export function descentTarget(frame, previous, dt) {
  const { motion, shape, searched, local } = frame;
  if (!(dt > 0 && dt <= 0.4 + eps && searched && !local)) return;
  if (!vertical(shape) || !vertical(previous) || !(motion?.share >= 0.018)) return;
  if (shape.length <= previous.length || shape.y <= previous.y || shape.length > 0.62) return;
  if (distance(previous, shape) > 0.16 || distance(motion, shape) > 0.16) return;
  return { x: shape.x, y: shape.y };
}
