import { distance } from './people-search.js';
const eps = 1e-6;
function low(b) {
  return (
    b.y >= 0.84 &&
    b.shoulder.y >= 0.82 &&
    b.shoulder.y <= 1 &&
    b.hip.y <= 1 &&
    Math.abs(b.up) <= 0.44
  );
}
// A torso close to the edge is insufficient. Look for a supported descent
// on that same measured track before accepting a near-horizontal endpoint.
function descent(rows) {
  const last = rows.at(-1),
    b = last.body;
  if (!low(b)) return;
  for (let i = 2; i < rows.length - 2; i++) {
    const ref = rows[i],
      p = ref.body,
      L = p.length;
    if (
      !p.knee ||
      p.knee.y - p.hip.y < 0.45 * L ||
      b.y - p.y < 1.1 * L ||
      b.shoulder.y - p.shoulder.y < 1.5 * L ||
      b.hip.y - p.hip.y < 0.7 * L ||
      Math.abs(b.x - p.x) > 1.8 * L ||
      last.t - ref.t > 2.2 + eps
    )
      continue;
    if (
      ref.t - rows[i - 2].t > 0.8 + eps ||
      !rows.slice(i - 2, i + 1).every((q) => q.body.up > 0.88 && distance(q.body, p) < 0.35 * L)
    )
      continue;
    let drops = 0,
      depth = 0,
      valid = true;
    for (let j = i + 1; j < rows.length; j++) {
      const r = rows[j],
        a = rows[j - 1],
        m = r.motion;
      const dy = r.body.y - a.body.y;
      if (r.t - a.t > 0.8 + eps || Math.abs(r.body.x - a.body.x) > 1.35 * L || dy < -0.55 * L) {
        valid = false;
        break;
      }
      if (
        r.t - a.t <= 0.4 + eps &&
        dy > 0.3 * L &&
        dy / (r.t - a.t) > 1.5 * L &&
        m?.share >= 0.025 &&
        distance(m, r.body) < 1.15 * L
      ) {
        drops++;
        depth += dy;
      }
    }
    if (
      valid &&
      drops >= 2 &&
      depth >= 0.9 * L &&
      last.motion?.share >= 0.015 &&
      distance(last.motion, b) < L &&
      rows
        .slice(i + 1, -1)
        .some((q) => q.body.y > 0.83 && (!q.body.knee || !q.body.ankle || q.body.ankle.y > 0.9))
    )
      return ref.t;
  }
}

export class BorderRule {
  clock = -Infinity;
  histories = new Map();
  recent = [];
  step(t, tracked, motion) {
    if (!Number.isFinite(t) || t < 0) throw Error('Sai mốc video.');
    if (t <= this.clock || t - this.clock > 0.4 + eps) {
      this.histories.clear();
      this.recent = [];
    }
    this.clock = t;
    this.recent = this.recent.filter((e) => t - e.at < 2.4 - eps);
    const events = [...tracked.events];
    for (const e of events) if (e.kind === 'fall') this.recent.push(e);
    if (tracked.ambiguous) this.histories.clear();
    for (const [id, rows] of this.histories)
      if (t - rows.at(-1).t > 0.8 + eps) this.histories.delete(id);
    if (!tracked.ambiguous)
      for (const { id, body } of tracked.visible) {
        const rows = (this.histories.get(id) ?? []).filter((r) => t - r.t <= 3 + eps);
        const owned =
          motion &&
          !tracked.visible.some(
            (q) => q.id !== id && distance(q.body, motion) < distance(body, motion) + 0.05,
          );
        rows.push({ t, body, motion: owned ? motion : null });
        this.histories.set(id, rows);
        if (
          tracked.waiting ||
          tracked.cleared.length ||
          this.recent.some((e) => e.person == null || e.person === id)
        )
          continue;
        const start = descent(rows);
        if (start == null) continue;
        const alarm = {
          kind: 'fall',
          mode: 'border',
          person: id,
          at: t,
          start,
          detail:
            'Quỹ đạo #' + id + ' · Thân hạ nhanh qua hai bước rồi nằm gần ngang ở mép dưới ảnh.',
        };
        this.recent.push(alarm);
        events.push(alarm);
      }
    return { ...tracked, events };
  }
}
