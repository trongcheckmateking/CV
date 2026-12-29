import { invertedLanding } from './inversion.js';
import { DistantFallDetector } from './distant.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// The silhouette is an axis. Crossing +90° to -90° is continuous.
const turn = (a, b) => 90 - Math.abs(Math.abs(a.angle - b.angle) - 90);

function alert(start, at, mode, detail) {
  return {
    kind: 'fall',
    mode,
    start,
    at,
    detail: detail + ' Có thể nhầm với nằm xuống. Hãy xem lại.',
  };
}

// Single fixed camera. Use a short burst of local motion to link the last
// upright pose to a stationary outline, even if the pose disappears briefly.
function projectedFall(history, key) {
  const secondary = key === 'secondary';
  const last = history.at(-1),
    outline = last[key];
  if (!outline || outline.length < 0.16 || outline.length > 0.8) return;
  if (
    secondary &&
    (outline.length > 0.68 || Math.abs(outline.angle) < 40 || outline.elongation < 1.5)
  )
    return;
  const begin = history.findLastIndex((p) => last.t - p.t >= 0.375 - 1e-6);
  if (begin < 1 || history.length - begin < 3) return;
  const settled = history.slice(begin);
  if (
    settled.some(
      ({ [key]: s }) =>
        !s ||
        distance(s, outline) > 0.12 * outline.length ||
        Math.abs(s.length - outline.length) > 0.2 * outline.length ||
        turn(s, outline) > 25,
    )
  )
    return;
  // If a larger component is present, insist that the smaller outline
  // remains separate and that no upright torso remains at the landing.
  if (
    secondary &&
    settled.some(
      ({ shape, secondary: s, body }) =>
        !shape ||
        distance(s, shape) < 0.5 * s.length ||
        (body && body.up >= 0.82 && distance(body, s) < 0.45 * s.length),
    )
  )
    return;
  const landing = settled[0].t;
  const linked = ({ body }) => body && distance(body, outline) < 0.45 * outline.length;
  const poses = settled.filter(linked);
  const low =
    poses.length >= 2 && poses.every((p) => p.body.up < 0.5) && Math.abs(outline.angle) > 40;
  const flat =
    !secondary &&
    settled.every((p) => Math.abs(p.shape.angle) > 60 && p.shape.elongation >= 2.2) &&
    history.some((p) => p.t >= landing - 0.25 && linked(p));
  for (let i = begin - 1; i >= 0; i--) {
    const { t, body, [key]: shape } = history[i];
    if (landing - t > 0.6 + 1e-6) break;
    if (!body || body.length > 0.18 || body.up < 0.55) continue;
    const travel = distance(body, outline);
    if (travel > 1.25 * outline.length || travel < 0.3 * outline.length) continue;
    const transient = history.slice(i + 1, begin + 1);
    if (
      !transient.some(
        ({ region: r }) =>
          r && r.share >= settled[0][key].share && distance(r, outline) < 0.5 * outline.length,
      )
    )
      continue;

    const down = outline.y - body.y > body.length;
    if (secondary) {
      if (body.up < 0.82) continue;
      const rotated =
        shape &&
        distance(shape, body) < 0.5 * shape.length &&
        Math.abs(shape.angle) < 30 &&
        turn(shape, outline) > 35;
      const horizontal = down && Math.abs(outline.angle) > 60 && outline.length >= 2 * body.length;
      if (rotated || horizontal)
        return alert(
          t,
          last.t,
          'secondary',
          'Một vùng nhỏ gần người xoay hoặc hạ nhanh rồi nằm nghiêng ổn định.',
        );
      continue;
    }
    // A diagonal fall may have more vertical than lateral travel. A partly
    // seated start needs independent evidence of a long horizontal outline.
    if (
      low &&
      travel >= 1.5 * body.length &&
      (body.up >= 0.82 || flat) &&
      (down || Math.abs(outline.x - body.x) > 1.5 * body.length)
    )
      return alert(t, last.t, 'oblique', 'Thân người nghiêng nhanh rồi giữ ổn định ở vị trí mới.');
    if (body.up < 0.82) continue;

    // When shoulders and hips overlap in projection the returned torso can
    // look upright. Demand a full-body span, not just a seat-sized patch.
    if (flat && down && travel > 0.5 * outline.length && outline.length > 3.5 * body.length)
      return alert(
        t,
        last.t,
        'projected',
        'Người hạ nhanh rồi vùng người nằm ngang và giữ ổn định.',
      );

    // Looking down the fall direction, use a visible swing followed by
    // foreshortening. Anchor both ends to avoid switching to a shadow.
    if (
      shape &&
      Math.abs(shape.angle) < 20 &&
      shape.elongation >= 1.65 &&
      distance(shape, body) < 0.5 * shape.length &&
      linked(last) &&
      last.body.up >= 0.82 &&
      last.body.length < 0.68 * body.length &&
      transient.some(
        (p) =>
          p.shape && turn(shape, p.shape) > 35 && distance(p.shape, outline) < 0.3 * outline.length,
      )
    )
      return alert(
        t,
        last.t,
        'foreshortened',
        'Thân người ngắn lại trên ảnh sau khi xoay nhanh và dừng đột ngột.',
      );
  }
}

// Reject conflicting evidence only in a wide view. Missing observations
// alone are not evidence that someone has stood back up.
function contradicted(event, history) {
  const { t, body, shape, region } = history.at(-1);
  if (!shape || !body || body.length > 0.18) return false;
  const far = distance(shape, body) > shape.length;
  if (event.mode === 'recovered') return far && !history.some((p) => t - p.t <= 0.8 && p.region);
  const prior = history.at(-2);
  if (event.mode === 'lateral')
    return far && prior?.body && distance(prior.body, shape) > shape.length;
  if (event.mode === 'drop' && prior?.shape && region && region.share >= shape.share)
    return (
      prior.shape.y - shape.y > 0.5 * body.length &&
      Math.abs(shape.angle) < 30 &&
      turn(shape, prior.shape) > 35
    );
  return false;
}

export class MultiViewFallDetector {
  previous = new DistantFallDetector();
  history = [];
  lastAlert = -Infinity;
  trajectory = [];

  push(t, body, region, recovered = null, shape = null, secondary = null, crowded = false) {
    const event = this.previous.push(t, body, region, recovered, shape);
    if (t - this.lastAlert < 1.2 - 1e-6) return;
    const prev = this.history.at(-1);
    if (prev && t - prev.t > 0.4 + 1e-6) {
      this.history = [];
      this.trajectory = [];
    }
    if (crowded) {
      this.trajectory = this.trajectory.filter((s) => t - s.t <= 2.4 + 1e-6);
      this.trajectory.push({ t, body, region });
    } else this.trajectory = [];
    this.history = this.history.filter((p) => t - p.t <= 1.4 + 1e-6);
    this.history.push({ t, body: body ?? recovered, region, shape, secondary });
    const result =
      event && !contradicted(event, this.history)
        ? event
        : (projectedFall(this.history, 'shape') ??
          projectedFall(this.history, 'secondary') ??
          invertedLanding(this.trajectory));
    if (result) {
      this.lastAlert = t;
      this.trajectory = [];
      this.history = [];
      return result;
    }
  }

  finish(t) {
    if (t - this.lastAlert >= 1.2) return this.previous.finish(t);
  }
}
