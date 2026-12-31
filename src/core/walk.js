import { distance } from './people-search.js';
const eps = 1e-6;
const upright = (b) => b?.up >= 0.88 && b.knee?.y > b.hip.y + 0.22 * b.length;
const fall = (e) => e.kind === 'fall';

// Torso coordinates are in image heights, including x. A truncated limb
// or a position near the border is never enough to discard a notification.
function suspect(e, b, previous, width) {
  if (e.mode !== 'tilt' || e.person == null || e.delayedFrom != null || !previous || !upright(b))
    return false;
  const L = b.length;
  const left = b.x <= width / 2;
  const edge = (q) => (left ? q.x : width - q.x);
  return (
    edge(b) >= 0 &&
    edge(b) < 0.5 * L &&
    edge(previous) >= 0 &&
    edge(previous) < L &&
    L > 2 * previous.length &&
    (!b.ankle || b.ankle.y > 1)
  );
}

function continuing(p, b, t) {
  const { first, last, inward } = p;
  const L = first.length;
  if (
    !upright(b) ||
    b.length < 0.67 * L ||
    b.length > 1.5 * L ||
    (b.x - last.x) * inward < -0.08 * L ||
    distance(last, b) > 0.75 * L ||
    Math.abs(first.y - b.y) > 0.55 * L ||
    t - p.event.at > 0.75 + eps
  )
    return false;
  p.last = b;
  p.count++;
  if (p.count >= 2 && t - p.event.at >= 0.35 - eps && (b.x - first.x) * inward >= 0.3 * L)
    return true;
  if (t - p.event.at >= 0.75 - eps) return false;
}

// Only hold a solitary, localized tilt. If the evidence is interrupted,
// restore it at the current time with a reference to the initial alert.
export class WalkRule {
  previous = new Map();
  clock = -Infinity;
  constructor(aspect) {
    if (!(Number.isFinite(aspect) && aspect > 0)) throw Error('Sai tỷ lệ ảnh.');
    this.width = aspect;
  }
  step(t, tracked, end = false, bodies = []) {
    if (!Number.isFinite(t) || t < 0) throw Error('Sai mốc video.');
    if (t <= this.clock) {
      this.previous.clear();
      this.pending = null;
    }
    const gap = t - this.clock > 0.4 + eps || tracked.ambiguous;
    this.clock = t;
    const { visible } = tracked;
    const alerts = tracked.events.filter(fall);
    const events = tracked.events.slice();
    const body = (id) => visible.find((v) => v.id === id)?.body;
    // A second candidate can be unassigned when the tracker is full.
    const clean = (id, b) =>
      b &&
      bodies.every(
        (q) =>
          distance(q, b) < 0.25 * Math.min(q.length, b.length) ||
          distance(q, b) > 1.25 * Math.max(q.length, b.length),
      ) &&
      visible.every(
        (v) => v.id === id || distance(v.body, b) > 1.25 * Math.max(v.body.length, b.length),
      );
    const p = this.pending;
    let held, cleared;
    if (p) {
      const b = body(p.event.person);
      const decision =
        gap || alerts.length || !clean(p.event.person, b) ? false : continuing(p, b, t);
      if (decision !== undefined || end) {
        this.pending = null;
        if (decision) cleared = p.event.at;
        else
          events.unshift({
            ...p.event,
            at: t,
            delayedFrom: p.event.at,
            detail: p.event.detail + ' Chưa đủ bằng chứng người đi tiếp ở mép ảnh.',
          });
      }
    }
    if (gap) this.previous.clear();
    for (const [id, v] of this.previous) if (t - v.t > 0.4 + eps) this.previous.delete(id);
    if (!gap && !p && !end && alerts.length === 1) {
      const e = alerts[0],
        b = body(e.person);
      if (clean(e.person, b) && suspect(e, b, this.previous.get(e.person)?.body, this.width)) {
        this.pending = {
          event: e,
          first: b,
          last: b,
          count: 0,
          inward: b.x < this.width / 2 ? 1 : -1,
        };
        events.splice(events.indexOf(e), 1);
        held = t;
      }
    }
    if (!tracked.ambiguous) for (const v of visible) this.previous.set(v.id, { body: v.body, t });
    return {
      ...tracked,
      events,
      walkHeld: held,
      walkCleared: cleared,
      walkPending: !!this.pending,
    };
  }
}
