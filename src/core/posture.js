import { torso } from './fall.js';

// Coordinates in frame heights. Missing or occluded limbs are never synthesized.
export function posture(points, aspect) {
  if (!Number.isFinite(aspect) || aspect <= 0) return null;
  const body = torso(points, aspect);
  if (!body || !Number.isFinite(body.length)) return null;
  function center(i) {
    const pair = [points[i], points[i + 1]].filter(
      (p) => p?.visibility >= 0.45 && Number.isFinite(p.x + p.y),
    );
    if (!pair.length) return null;
    return {
      x: (aspect * pair.reduce((s, p) => s + p.x, 0)) / pair.length,
      y: pair.reduce((s, p) => s + p.y, 0) / pair.length,
    };
  }
  return {
    ...body,
    shoulder: center(11),
    hip: center(23),
    knee: center(25),
    ankle: center(27),
    wrist: center(15),
  };
}
