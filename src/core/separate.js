import { distance } from './people-search.js';

const eps = 1e-6;
const isFall = (e) => e.kind === 'fall';
const near = (a, b) => distance(a, b) < 1.25 * Math.max(a.length, b.length);
const same = (a, b) =>
  distance(a, b) < 0.25 * Math.min(a.length, b.length) &&
  Math.abs(a.up - b.up) < 0.25 &&
  Math.max(a.length, b.length) < 1.5 * Math.min(a.length, b.length);

// The frame-level detector can confirm a second fall when the per-track
// detector confirms the first one. Do not infer ownership from salience.
function owner(tracked, frame) {
  const { selected, bodies } = frame;
  if (!selected || tracked.ambiguous) return;
  const matches = tracked.visible.filter((v) => same(v.body, selected));
  if (matches.length !== 1) return;
  const v = matches[0];
  if (tracked.visible.some((q) => q !== v && near(q.body, v.body))) return;
  if (bodies.some((b) => near(b, v.body) && !same(b, v.body))) return;
  return v;
}
function supported(mode, b) {
  if (mode === 'tilt') return Math.abs(b.up) <= 0.54;
  if (mode === 'backward') return b.up < -0.55 && (b.knee?.y < b.hip.y || b.ankle?.y < b.hip.y);
  return false;
}
export class SeparateAlerts {
  recent = [];
  seen = new Map();
  standing = new Map();
  clock = -Infinity;
  step(t, tracked, frame) {
    if (!Number.isFinite(t) || t < 0) throw Error('Sai mốc video.');
    if (t <= this.clock || t - this.clock > 0.4 + eps) {
      this.last = null;
      this.recent = [];
      this.seen.clear();
      this.standing.clear();
    }
    this.clock = t;
    this.recent = this.recent.filter((e) => t - e.at < 2.4 - eps);
    for (const [id, p] of this.seen) if (t - p.t > 0.6 + eps) this.seen.delete(id);
    if (tracked.ambiguous || tracked.relinked) this.standing.clear();
    for (const [id, p] of this.standing) if (t - p.t > 1.6 + eps) this.standing.delete(id);
    const v = owner(tracked, frame);
    const before = this.standing.get(v?.id);
    const dropped = before && v.body.y - before.body.y > 0.65 * before.body.length;
    const single =
      v &&
      tracked.visible.length === 1 &&
      frame.bodies.length === 1 &&
      ![...this.seen].some(([id, p]) => id !== v.id && near(p.body, v.body));
    const prev = this.last;
    const consistent =
      v &&
      prev?.id === v.id &&
      !tracked.joined &&
      !tracked.relinked &&
      distance(prev.body, v.body) < 0.8 * Math.min(prev.body.length, v.body.length) &&
      Math.max(prev.body.length, v.body.length) < 1.5 * Math.min(prev.body.length, v.body.length);
    const events = tracked.events.map((e) => {
      if (e.repeatOf == null) return e;
      // A single visible track can hide a competing, unassigned detection.
      if (single && consistent && prev.single && prev.landing === e.repeatOf)
        return { ...e, repeatPerson: v.id };
      const { repeatOf, ...separate } = e;
      return separate;
    });
    const alerts = events.filter(isFall);
    const scene = frame.events.filter(isFall);
    if (
      consistent &&
      !tracked.waiting &&
      !tracked.cleared?.length &&
      alerts.length === 1 &&
      alerts[0].person != null &&
      alerts[0].person !== v.id &&
      tracked.visible.some((q) => q.id === alerts[0].person) &&
      scene.length === 1 &&
      scene[0].at === t &&
      scene[0].person == null &&
      (scene[0].mode !== 'tilt' || dropped) &&
      supported(scene[0].mode, prev.body) &&
      supported(scene[0].mode, v.body) &&
      !this.recent.some((e) => e.person == null || e.person === v.id)
    ) {
      const e = scene[0];
      events.push({
        ...e,
        person: v.id,
        companion: true,
        detail: 'Quỹ đạo #' + v.id + ' · Xác nhận riêng người thứ hai. ' + (e.detail ?? ''),
      });
    }
    for (const e of events) if (isFall(e)) this.recent.push(e);
    this.last = v && {
      ...v,
      single,
      landing: alerts.find((e) => e.mode === 'landing' && e.person === v.id)?.at,
    };
    for (const q of tracked.visible) {
      this.seen.set(q.id, { body: q.body, t });
      if (!tracked.ambiguous && q.body.up > 0.85) this.standing.set(q.id, { body: q.body, t });
    }
    return { ...tracked, events };
  }
}
