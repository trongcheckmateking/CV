// All distances are in frame heights. The search center is never a pose.
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function nearRival(focus, t, rejected, body) {
  if (!body) return false;
  return (
    rejected.some((p) => distance(body, p) < Math.max(0.09, p.length)) ||
    focus.others.some((p) => t - p.t <= 1.6 && distance(body, p) < Math.max(0.09, p.length))
  );
}

export function searchRegion(focus, t, rejected, shapes, motion) {
  const last = focus.patch ?? focus.last;
  if (!focus.crowded || focus.ambiguous || !last || t - last.t > 1.6 || t <= last.t) return null;
  const rivals = [...rejected, ...focus.others.filter((p) => t - p.t <= 1.6)];
  const safe = (p) => !rivals.some((q) => distance(p, q) < Math.max(0.09, 0.85 * q.length));
  const recent =
    focus.hint && t - focus.hint.t <= 0.6 + 1e-6 && focus.hint.t >= last.t ? focus.hint : last;
  // Once two local observations agree, prefer a persistent silhouette at
  // the same position over a second person's motion across the scene.
  const steady =
    focus.patch?.hits >= 2 &&
    t - last.t <= 0.8 + 1e-6 &&
    shapes.find(
      (p) => p && p.share >= 0.012 && p.length < 0.75 && safe(p) && distance(p, last) < 0.12,
    );
  const candidates = [motion, focus.guide].filter(
    (p) =>
      p &&
      p.share >= 0.015 &&
      (p.t === undefined || p.t === t) &&
      safe(p) &&
      distance(recent, p) < 0.32 &&
      distance(p, last) < 0.46,
  );
  const guide =
    steady && candidates[0] && distance(steady, candidates[0]) > 0.18
      ? steady
      : (candidates[0] ?? recent);
  if (candidates.length && guide !== steady) focus.hint = { ...guide, t };
  // A foreground component can persist after the person stops moving.
  // Only accept it near an already associated observation or motion chain.
  const nearby = shapes.filter(
    (p) =>
      p &&
      p.share >= 0.012 &&
      p.length < 0.75 &&
      safe(p) &&
      distance(p, guide) < 0.15 &&
      distance(p, last) < 0.46,
  );
  nearby.sort((a, b) => distance(a, guide) - distance(b, guide));
  const center = nearby[0] ?? guide;
  if (!safe(center)) return null;
  return { x: center.x, y: center.y, last, rivals };
}

export function validRecovery(area, body, aspect) {
  if (!body) return false;
  // A centered crop can extend past the source. Require both ends of
  // the measured shoulder-to-hip axis to be inside the actual image.
  const halfHeight = (body.length * Math.abs(body.up)) / 2;
  const halfWidth = (body.length * Math.sqrt(Math.max(0, 1 - body.up ** 2))) / 2;
  return (
    body.x >= halfWidth &&
    body.x <= aspect - halfWidth &&
    body.y >= halfHeight &&
    body.y <= 1 - halfHeight &&
    body.length <= Math.min(0.43, Math.max(0.18, 2.4 * area.last.length)) &&
    distance(area, body) < 0.15 &&
    distance(area.last, body) < 0.45 &&
    !area.rivals.some((p) => distance(body, p) < Math.max(0.09, p.length))
  );
}

// Invert rotation of the image patch, then convert x,z to image-width units.
export function mapPatch(points, center, side, turn, aspect) {
  const a = (turn * Math.PI) / 2,
    cos = Math.cos(a),
    sin = Math.sin(a);
  return points.map((p) => ({
    ...p,
    x: (center.x + side * ((p.x - 0.5) * cos + (p.y - 0.5) * sin)) / aspect,
    y: center.y + side * ((p.y - 0.5) * cos - (p.x - 0.5) * sin),
    z: (p.z * side) / aspect,
  }));
}
