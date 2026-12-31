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

// The direction of the projected torso can reverse in a fall towards the
// camera. One missing ankle should not invalidate an entire measured pair.
const highKnee = (b) => b.knee?.y < b.hip.y - 0.25 * b.length;
const highAnkle = (b) => b.ankle?.y < b.hip.y - 0.4 * b.length;
function inverted(b) {
  if (!b?.hip || !b.shoulder || b.up >= -0.8 || !(b.length >= 0.055)) return false;
  return highKnee(b) || highAnkle(b);
}
function supported(rows, start, p, id, b) {
  const L = Math.max(0.09, p.length, b.length);
  if (
    p.up < 0.84 ||
    p.length < 0.06 ||
    Math.abs(b.x - p.x) > 0.95 * L ||
    b.y - p.y < 1.25 * L ||
    b.y - p.y > Math.min(0.48, 4 * L) ||
    Math.max(b.length, p.length) > 2 * Math.min(b.length, p.length)
  )
    return false;
  let moving = 0,
    above = false,
    below = false;
  for (const row of rows.slice(start)) {
    const { motion: m, visible } = row;
    const rival = visible.filter((v) => v.id !== id);
    if (
      rival.some(({ body: q }) => Math.abs(q.x - b.x) < 1.2 * L && q.y > p.y - L && q.y < b.y + L)
    )
      return false;
    if (
      !m ||
      m.share < 0.018 ||
      Math.abs(m.x - b.x) > 1.4 * L ||
      m.y < p.y - 1.25 * L ||
      m.y > b.y + L
    )
      continue;
    if (rival.some(({ body: q }) => distance(q, m) < 1.4 * L)) return false;
    if (m.y < p.y + 0.45 * L) above = true;
    if (above && m.y > b.y - 0.55 * L && m.share >= 0.04) below = true;
    if (m.share >= 0.03) moving++;
  }
  return above && below && moving >= 2;
}

export class AxisReturn {
  rows = [];
  clock = -Infinity;
  recent = [];
  step(t, tracked, motion, extra = null) {
    if (!Number.isFinite(t) || t < 0) throw Error('Sai mốc video.');
    if (t <= this.clock || t - this.clock > 0.4 + eps) {
      this.rows = [];
      this.recent = [];
    }
    this.clock = t;

    this.recent = this.recent.filter((e) => t - e.at < 2.4 - eps);
    for (const e of tracked.events) if (e.kind === 'fall') this.recent.push(e);
    if (tracked.ambiguous || tracked.cleared?.length) {
      this.rows = [];
      return tracked;
    }
    this.rows = this.rows.filter((q) => t - q.t <= 1.4 + eps);
    const prev = this.rows.at(-1);
    this.rows.push({ t, visible: tracked.visible, motion, extra });
    if (!prev || tracked.waiting) return tracked;
    const events = tracked.events.slice();
    for (const { id, body: b } of tracked.visible) {
      if (!inverted(b) || this.recent.some((e) => e.person == null || e.person === id)) continue;
      const a = prev.visible.find((q) => q.id === id)?.body;
      if (!inverted(a) || distance(a, b) > 0.85 * Math.max(a.length, b.length)) continue;
      if (![a, b].some(highKnee) || ![a, b].some(highAnkle)) continue;
      const start = this.rows.slice(0, -2).find((row, i) => {
        const p = row.visible.find((q) => q.id === id)?.body ?? row.extra;
        return p && t - row.t >= 0.35 && supported(this.rows, i, p, id, b);
      });
      if (!start) continue;
      const e = {
        kind: 'fall',
        mode: 'axisReturn',
        person: id,
        start: start.t,
        at: t,
        detail:
          'Quỹ đạo #' +
          id +
          ' · Thân hạ nhanh rồi vai thấp hơn hông và chân ở phía trên qua hai mẫu.',
      };
      this.recent.push(e);
      events.push(e);
    }
    return { ...tracked, events };
  }
}
