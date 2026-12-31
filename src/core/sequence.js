// Coordinates use frame height as unit. A track has one causal history.
// Observations from overlapping crops must not spawn duplicate people.
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clip = (n, max = 3) => Math.min(max, Math.max(-max, n));
export function uniqueBodies(rows, aspect) {
  const out = [];
  for (const b of rows) {
    if (
      !b ||
      !Number.isFinite(b.x + b.y + b.length + b.up) ||
      b.length < 0.055 ||
      b.length > 0.75 ||
      b.x < 0 ||
      b.x > aspect ||
      b.y < 0 ||
      b.y > 1.04
    )
      continue;
    if (out.some((q) => dist(q, b) < 0.58 * Math.max(q.length, b.length))) continue;
    out.push(b);
  }
  return out.slice(0, 6);
}
export function crops(w, h) {
  if (w / h < 1.36) return [];
  const width = Math.min(w, Math.ceil(Math.max(w * 0.54, h)));
  return [0, w - width].map((x) => ({ x, width }));
}
function similarity(a, b) {
  if (!a || !b) return null;
  return a.reduce((s, n, i) => s + Math.min(n, b[i]), 0);
}
function cost(p, b, t) {
  const dt = t - p.at,
    a = p.body,
    L = Math.max(a.length, b.length),
    sim = similarity(a.color, b.color);
  if (dt > 1.6 || L > 2.6 * Math.min(a.length, b.length)) return Infinity;
  const gap = dt > 0.65;
  if (gap && (sim == null || sim < 0.62)) return Infinity;
  const d = dist(a, b) / L;
  if (d > Math.min(2.2, 0.82 + dt * 3.1) || (gap && d > 1.25)) return Infinity;
  const projected = { x: a.x + clip(p.vx * dt, 0.55 * L), y: a.y + clip(p.vy * dt, 0.55 * L) };
  return (
    (0.6 * dist(projected, b)) / L +
    0.4 * d +
    Math.abs(Math.log(b.length / a.length)) * 0.24 +
    (sim == null ? 0 : (1 - sim) * 0.4) +
    dt * 0.3
  );
}
export class Tracks {
  pool = [];
  clock = -1;
  next = 1;
  step(t, bodies) {
    if (!Number.isFinite(t) || t < 0 || t <= this.clock) throw Error('Thời gian phải tăng.');
    this.clock = t;
    this.pool = this.pool.filter((p) => t - p.at <= 1.6);
    const pairs = [];
    for (const p of this.pool)
      for (const b of bodies) {
        const c = cost(p, b, t);
        if (Number.isFinite(c)) pairs.push({ p, b, c });
      }
    pairs.sort((a, b) => a.c - b.c);
    const used = new Set(),
      match = new Map(),
      blocked = new Set();
    // A close tie after a gap is a new identity, never a forced match.
    for (const { p, b, c } of pairs) {
      if (used.has(p) || match.has(b) || blocked.has(b)) continue;
      if (
        pairs.some(
          (q) =>
            (q.p === p) !== (q.b === b) &&
            !used.has(q.p) &&
            !match.has(q.b) &&
            Math.abs(q.c - c) < (t - p.at > 0.65 ? 0.22 : 0.075),
        )
      ) {
        blocked.add(b);
        continue;
      }
      used.add(p);
      match.set(b, p);
    }
    const list = bodies.map((b) => {
      let p = match.get(b);
      if (!p) {
        p = { id: this.next++, hist: [], vx: 0, vy: 0 };
        this.pool.push(p);
      }
      const dt = t - p.at;
      p.recovered = dt > 0.65;
      if (p.recovered) p.hist = [];
      if (p.body) {
        p.vx = (b.x - p.body.x) / dt;
        p.vy = (b.y - p.body.y) / dt;
      }
      p.at = t;
      p.body = b;
      p.hist = p.hist.filter((h) => t - h.t <= 1.6 + 1e-6);
      p.hist.push({ t, b });
      return p;
    });
    this.pool = this.pool.sort((a, b) => b.at - a.at).slice(0, 18);
    return list;
  }
}
// Relative vertical motion, rotation, leg geometry and speed across three
// causal time windows. No absolute scene position or source metadata.
export function features(hist) {
  const { t, b } = hist.at(-1);
  const prior = hist.filter((v) => v.t < t - 0.15 && v.b.up > 0.82);
  if (prior.length < 2) return;
  const base = prior.reduce((a, v) => (v.b.y < a.b.y ? v : a));
  const a = base.b,
    L = a.length;
  const drop = (b.y - a.y) / L;
  if (drop < 0.32 || t - base.t < 0.3 || t - hist.at(-2).t > 0.65) return;
  const dy = (h) => (b.y - h.b.y) / L;
  const maxSpeed = Math.max(
    ...hist.filter((h) => t - h.t >= 0.12 && t - h.t <= 0.65).map((h) => dy(h) / (t - h.t)),
    0,
  );
  const v = [
    drop,
    (b.hip.y - a.hip.y) / L,
    (b.shoulder.y - a.shoulder.y) / L,
    Math.abs(b.x - a.x) / L,
    b.up,
    Math.abs(b.up),
    b.length / L - 1,
    Math.abs(Math.log(b.length / L)),
    maxSpeed / 3,
    b.knee ? (b.knee.y - b.hip.y) / b.length : 0,
    b.ankle ? (b.ankle.y - b.hip.y) / b.length : 0,
    Number(!b.knee),
    Number(!b.ankle),
    drop * (1 - b.up),
  ];
  for (const [lo, hi] of [
    [0, 0.35],
    [0.35, 0.8],
    [0.8, 1.61],
  ]) {
    const rows = hist.filter((h) => t - h.t >= lo && t - h.t < hi);
    for (const f of [dy, (h) => h.b.up, (h) => Math.abs(h.b.x - b.x) / L])
      v.push(rows.reduce((n, h) => n + f(h), 0) / Math.max(1, rows.length));
  }
  return v.map((n) => clip(n));
}
export function score(x, model) {
  if (!x) return 0;
  const z = x.reduce((s, v, i) => s + v * model.weights[i], model.bias);
  return 1 / (1 + Math.exp(-z));
}
