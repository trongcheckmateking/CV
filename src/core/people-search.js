// Search the unexplained motion, irrespective of which side of the image it is on.
// All distances are in frame heights. A foreground component can guide a crop,
// but can never be returned as a body measurement.
export const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
export function searchPerson(bodies, motion, shape) {
  if (!bodies.length || !motion || motion.share < 0.009) return;
  const center = shape && shape.share >= 0.009 && distance(shape, motion) < 0.23 ? shape : motion;
  if (
    bodies.some(
      (b) =>
        distance(b, center) < Math.max(0.23, b.length * 1.8) ||
        distance(b, motion) < Math.max(0.16, b.length),
    )
  )
    return;
  return { x: center.x, y: 0.6 * center.y + 0.4 * motion.y };
}
export function distinctPerson(b, center, bodies, aspect) {
  return !!(
    b &&
    b.length <= 0.44 &&
    distance(b, center) < 0.19 &&
    [b.shoulder, b.hip].every((p) => p && p.x >= 0 && p.x <= aspect && p.y >= 0 && p.y <= 1) &&
    bodies.every((p) => distance(p, b) > Math.max(0.16, 1.15 * p.length, 1.15 * b.length))
  );
}
