import { FallDetector } from './fall-detector.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// A foreground axis at +89° is only two degrees from one at -89°.
const rotation = (a, b) => 90 - Math.abs(Math.abs(a.angle - b.angle) - 90);

function lateralFall(history) {
  const last = history.at(-1),
    shape = last.shape;
  if (!shape || shape.length < 0.16 || shape.length > 0.68) return;
  // Wait for the new posture to settle. Use seconds rather than frame count.
  const begin = history.findLastIndex((p) => last.t - p.t >= 0.375 - 1e-6);
  if (begin < 0 || history.length - begin < 3) return;
  const settled = history.slice(begin);
  if (
    settled.some(
      ({ shape: s }) =>
        !s ||
        distance(s, shape) > 0.1 * shape.length ||
        rotation(s, shape) > 18 ||
        Math.abs(s.length - shape.length) > 0.24 * shape.length,
    )
  )
    return;
  const target = settled[0].t;
  const poses = history.filter((p) => p.body && p.t >= target - 1 && p.t <= target + 0.2 + 1e-6);
  const linked = (s) => poses.some((p) => distance(p.body, s) < 0.65 * shape.length);
  if (!linked(shape)) return;
  for (let i = begin - 1; i >= 0; i--) {
    const { t, shape: before, body } = history[i];
    const dt = target - t;
    if (dt > 0.4 + 1e-6) break;
    if (!before || dt < 0.18 || !linked(before)) continue;
    const dx = Math.abs(shape.x - before.x),
      dy = Math.abs(shape.y - before.y);
    if (
      dx < Math.max(0.25 * shape.length, 0.3 * dt, 1.1 * dy) ||
      dx > 1.3 * shape.length ||
      distance(before, shape) < 0.3 * shape.length ||
      distance(before, shape) > 0.65
    )
      continue;
    // Projected motion can be almost horizontal under an elevated camera.
    const rotated =
      Math.abs(shape.angle) >= 30 && shape.elongation >= 1.65 && rotation(before, shape) >= 28;
    // A fall along the viewing direction can look upright again on the floor.
    // Require a visible swing and substantial foreshortening of the torso.
    const shortened =
      body &&
      last.body &&
      body.up >= 0.82 &&
      Math.abs(before.angle) < 30 &&
      last.body.length < 0.68 * body.length &&
      dx > 0.5 * shape.length &&
      history
        .slice(i + 1, begin + 1)
        .some(({ shape: s }) => s && Math.abs(s.angle) > 35 && rotation(s, before) > 35);
    if (!rotated && !shortened) continue;
    return {
      kind: 'fall',
      mode: 'lateral',
      start: t,
      at: last.t,
      detail:
        (rotated
          ? 'Vùng người dịch ngang nhanh, xoay nghiêng rồi giữ nguyên tư thế.'
          : 'Vùng người xoay nhanh, chiều dài thân trên ảnh giảm rõ và vị trí ổn định.') +
        ' Có thể nhầm với nằm xuống. Hãy xem lại.',
    };
  }
}

// Alternative for a fixed wide view. Never let a rejected pose alert block a
// subsequent change in silhouette. Keep the standard rule for close views,
// sparse foreground observations and falls with strong downward evidence.
export class DistantFallDetector {
  standard = new FallDetector();
  history = [];
  lastAlert = -Infinity;
  occupied = null;

  push(t, body, region, recovered = null, shape = null) {
    // A standing subject in the reference can leave a second, spurious outline.
    // In that case keep the posture rule as an independent source of alerts.
    this.occupied ??= (body ?? recovered)?.up >= 0.82;
    const previous = this.history.at(-1);
    if (previous && t - previous.t > 0.4 + 1e-6) this.history = [];
    this.history = this.history.filter((p) => t - p.t <= 1.8 + 1e-6);
    this.history.push({ t, body: body ?? recovered, shape });
    const original = this.standard.push(t, body, region, recovered);
    if (t - this.lastAlert < 1.2 - 1e-6) return;
    const distant = this.history.filter(
      (p) =>
        p.shape &&
        p.body &&
        p.body.length <= 0.18 &&
        p.shape.length <= 0.68 &&
        distance(p.body, p.shape) < 0.65 * p.shape.length,
    );
    const wideView = distant.length >= 2;
    let event = wideView ? lateralFall(this.history) : null;
    if (
      !event &&
      original &&
      (this.occupied || !wideView || ['landing', 'occluded', 'drop'].includes(original.mode))
    )
      event = original;
    if (event) {
      this.history = [];
      this.lastAlert = t;
      return event;
    }
  }

  finish(t) {
    if (t - this.lastAlert < 1.2) return;
    return this.standard.finish(t);
  }
}
