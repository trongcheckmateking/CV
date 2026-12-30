// Distances are in frame heights. A weak bend cue may postpone an existing
// alarm, but only measured recovery of the same track can clear it.
import { distance } from './people-search.js';

const eps = 1e-6;
const supported = new Set(['descent', 'tilt', 'collapse', 'knee']);
function planted(p, b) {
  return (
    b.ankle && distance(p.ankle, b.ankle) < 0.52 * p.length && Math.abs(b.x - p.x) < 0.4 * p.length
  );
}
function reference(rows) {
  const b = rows.at(-1).body;
  if (!b.ankle || !b.knee || b.up < -0.6 || b.ankle.y <= b.hip.y) return;
  for (let i = rows.length - 3; i > 0; i--) {
    const p = rows[i].body,
      L = p.length,
      a = rows[i - 1].body;
    if (
      !p.ankle ||
      !p.knee ||
      p.up < 0.9 ||
      a.up < 0.9 ||
      p.knee.y - p.hip.y < 0.45 * L ||
      distance(a, p) > 0.35 * L ||
      !planted(p, b) ||
      b.shoulder.y - p.shoulder.y < 0.85 * L ||
      b.hip.y - p.hip.y > 1.45 * L ||
      b.ankle.y - b.hip.y < 0.25 * L
    )
      continue;
    const lowering = rows.slice(i + 1).map((q) => q.body);
    if (lowering.some((q) => !planted(p, q) || q.up < -0.65 || q.hip.y > p.ankle.y + 0.1 * L))
      continue;
    if (!lowering.some((q) => q.wrist && q.wrist.y > p.knee.y - 0.15 * L)) continue;
    if (lowering.filter((q) => q.shoulder.y - p.shoulder.y > 0.5 * L).length < 3) continue;
    return p;
  }
}

// Return false to release, true to clear and undefined to keep waiting.
function recovered(p, t, b) {
  const elapsed = t - p.event.at,
    ref = p.ref,
    L = ref.length;
  if (
    !b ||
    !planted(ref, b) ||
    elapsed > 1.2 + eps ||
    b.hip.y > p.low.hip.y + 0.28 * L ||
    b.shoulder.y > p.low.shoulder.y + 0.28 * L ||
    b.up < -0.65
  )
    return false;
  if (elapsed >= 0.45 && p.low.shoulder.y - b.shoulder.y < 0.25 * L) return false;
  const up =
    b.up >= 0.86 &&
    Math.abs(b.hip.y - ref.hip.y) < 0.35 * L &&
    Math.abs(b.shoulder.y - ref.shoulder.y) < 0.4 * L &&
    b.knee &&
    b.knee.y - b.hip.y > 0.4 * L;
  p.streak = up ? p.streak + 1 : 0;
  if (p.streak >= 2) return true;
  if (elapsed >= 1.2 - eps) return false;
}

export class ReturnRule {
  history = new Map();
  waiting = new Map();
  clock = -Infinity;
  step(t, tracked, selected, end = false) {
    if (!Number.isFinite(t) || t < 0) throw Error('Sai mốc video.');
    if (t <= this.clock) this.waiting.clear();
    const gap = t <= this.clock || t - this.clock > 0.4 + eps || tracked.ambiguous;
    this.clock = t;
    const poses = new Map(tracked.visible.map((x) => [x.id, x.body]));
    const next = new Map(),
      events = [],
      cleared = [],
      held = [];
    if (!gap)
      for (const [id, b] of poses) {
        const rows = (this.history.get(id) ?? []).filter((r) => t - r.t <= 1.8 + eps);
        rows.push({ t, body: b });
        next.set(id, rows);
      }
    this.history = next;
    const scene = selected && tracked.visible.filter((x) => distance(x.body, selected) < 0.05);
    const owner = (e) => e.person ?? (scene?.length === 1 ? scene[0].id : undefined);
    const alarms = tracked.events.filter((e) => e.kind === 'fall');
    const repeated = new Set();
    for (const [id, p] of this.waiting) {
      const repeat = alarms.some((e) => owner(e) === id);
      if (repeat) repeated.add(id);
      const decision = gap || repeat ? false : recovered(p, t, poses.get(id));
      if (decision === undefined && !end) continue;
      this.waiting.delete(id);
      if (decision) cleared.push(p.event.at);
      else if (!repeat)
        events.push({
          ...p.event,
          at: t,
          delayedFrom: p.event.at,
          detail: (p.event.detail ?? '') + ' Không xác nhận được người đứng lại.',
        });
    }
    for (const e of tracked.events) {
      const id = owner(e),
        rows = next.get(id);
      if (
        !end &&
        !repeated.has(id) &&
        e.kind === 'fall' &&
        supported.has(e.mode) &&
        rows &&
        alarms.length === 1
      ) {
        const ref = reference(rows);
        if (ref) {
          this.waiting.set(id, { ref, event: e, low: poses.get(id), streak: 0 });
          held.push(t);
          continue;
        }
      }
      events.push(e);
    }
    return { ...tracked, events, cleared, held, waiting: this.waiting.size };
  }
}
