import { distance } from './people-search.js';

// Coarse colour distribution only. No pixels or face descriptors retained.
export function palette(rgba) {
  const bins = new Float32Array(15);
  let n = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    if (!rgba[i + 3]) continue;
    const r = rgba[i],
      g = rgba[i + 1],
      b = rgba[i + 2];
    const hi = Math.max(r, g, b),
      lo = Math.min(r, g, b),
      d = hi - lo;
    if (hi < 50 || d < Math.max(22, hi * 0.22)) bins[hi < 75 ? 0 : hi < 170 ? 1 : 2]++;
    else {
      const h = hi === r ? (g - b) / d : hi === g ? 2 + (b - r) / d : 4 + (r - g) / d;
      bins[3 + ((Math.round(h * 2) + 12) % 12)]++;
    }
    n++;
  }
  if (n < 25) return;
  return bins.map((v) => v / n);
}
function overlap(a, b) {
  if (!a || !b) return 0;
  return a.reduce((n, v, i) => n + Math.min(v, b[i]), 0);
}
const eps = 1e-6;
// Display-only. Keep IDs and event histories immutable even for a strong match.
export class AppearanceHints {
  history = new Map();
  clock = -Infinity;
  step(t, tracked, read) {
    if (t <= this.clock || t - this.clock > 0.4 + eps || tracked.ambiguous) this.history.clear();
    this.clock = t;
    const hints = new Map();
    if (tracked.ambiguous) return hints;
    for (const [id, p] of this.history) if (t - p.at > 1.2 + eps) this.history.delete(id);
    const poses = tracked.visible.map(({ id, body }) => ({ id, body, color: read(body) }));
    const old = [...this.history.values()].filter((p) => !poses.some((v) => v.id === p.id));
    const candidates = [];
    for (const v of poses) {
      if (this.history.has(v.id)) continue;
      for (const p of old) {
        const a = p.body,
          b = v.body,
          L = Math.max(a.length, b.length);
        if (
          t - p.at <= 0.8 + eps ||
          Math.abs(a.x - b.x) > L ||
          distance(a, b) > Math.min(0.4, L * 2.8) ||
          L > 2.5 * Math.min(a.length, b.length)
        )
          continue;
        const score = overlap(p.color, v.color);
        if (
          score < 0.57 ||
          poses.some(
            (q) => q !== v && (distance(q.body, b) < L || overlap(p.color, q.color) > score - 0.12),
          )
        )
          continue;
        candidates.push({ v, p });
      }
    }
    for (const { v, p } of candidates) {
      if (candidates.some((q) => (q.v === v) !== (q.p === p))) continue;
      hints.set(v.id, p.id);
      this.history.delete(p.id);
    }
    for (const v of poses) {
      const prev = this.history.get(v.id);
      const hint = hints.get(v.id) ?? prev?.hint;
      const since = prev?.since ?? t;
      if (hint != null && t - since <= 0.8 + eps && !poses.some((q) => q.id === hint))
        hints.set(v.id, hint);
      this.history.set(v.id, { ...v, at: t, hint, since });
    }
    return hints;
  }
}
