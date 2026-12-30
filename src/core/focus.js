import { torso } from './fall.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Rank a standing person above a seated one on acquisition. Do not use this
// prior for matching: the person's projected height may collapse during a fall.
export function poseCandidates(landmarks, aspect) {
  const candidates = [];
  for (const [index, points] of landmarks.entries()) {
    const b = torso(points, aspect);
    if (!b || !Number.isFinite(b.x + b.y + b.length)) continue;
    const knees = [points[25], points[26]].filter((p) => p?.visibility >= 0.45);
    const leg = knees.length ? knees.reduce((s, p) => s + p.y - b.y, 0) / knees.length : b.length;
    const stance = Math.max(0, b.up * b.length * 0.5 + Math.min(leg, b.length * 1.6));
    candidates.push({ ...b, index, stance });
  }
  return candidates;
}

// One anonymous trajectory per analysis. Distances use frame heights, time
// uses video seconds. Predicted positions are never passed to the fall rules.
export class PoseFocus {
  last = null;
  vx = 0;
  vy = 0;
  crowded = false;
  challenger = null;
  guide = null;

  constructor(refine = true, reacquire = false, stable = false) {
    this.stable = stable;
    this.reacquire = reacquire;
    this.refine = refine;
  }
  others = [];
  pick(t, bodies, motion = null) {
    // A single crop must never steer the full-frame ranking. At expiry only,
    // retain identity if multiple recent measurements support the same track.
    if (
      this.last &&
      t - this.last.t > 1.6 &&
      this.patch?.hits >= 2 &&
      t - this.patch.t <= 0.8 + 1e-6
    ) {
      this.last = this.patch;
      this.vx = this.vy = 0;
      this.patch = null;
    }
    this.ambiguous = false;
    // The old track is about to expire. A single low crop cannot replace
    // it, but can justify one more short search before selecting a known
    // bystander. Do not block a possible returning full-frame target.
    if (
      this.stable &&
      this.crowded &&
      this.last &&
      this.patch?.hits === 1 &&
      t - this.last.t > 1.6 &&
      t - this.last.t <= 2.2 + 1e-6 &&
      t - this.patch.t <= 0.8 + 1e-6 &&
      this.patch.y - this.last.y >= 0.8 * this.last.length &&
      bodies.every(
        (b) =>
          distance(b, this.patch) > 0.25 &&
          this.others.some((o) => t - o.t <= 2.2 + 1e-6 && distance(o, b) < 0.65 * o.length),
      )
    ) {
      return { body: null, reset: false };
    }
    const choice = this.match(t, bodies, motion);
    if (choice.body || choice.reset || this.ambiguous) {
      this.patch = null;
      this.hint = null;
    }
    if (this.refine) {
      if (choice.reset) this.others = [];
      if (choice.body) {
        this.others = bodies.filter((b) => b !== choice.body).map((b) => ({ ...b, t }));
      }
    }
    return choice;
  }

  observePatch(t, body) {
    if (
      !this.reacquire ||
      !this.crowded ||
      !body ||
      this.ambiguous ||
      !this.last ||
      t <= this.last.t
    )
      return;
    const prior = this.patch;
    const linked =
      prior && t > prior.t && t - prior.t <= 0.6 + 1e-6 && distance(prior, body) < 0.22;
    this.patch = { ...body, t, hits: linked ? prior.hits + 1 : 1 };
  }

  match(t, bodies, motion = null) {
    const last = this.last;
    const dt = last ? t - last.t : Infinity;
    const wasCrowded = this.crowded && dt <= 1.6;
    if (last && dt > 1.6) {
      this.last = null;
      this.challenger = null;
      this.crowded = false;
    }
    const separated = bodies.some((p, i) =>
      bodies.slice(i + 1).some((q) => distance(p, q) > 1.6 * Math.max(p.length, q.length)),
    );
    this.crowded ||= separated;
    if (!this.crowded) {
      // Keep fast single-person falls, even when only the hips are in view.
      const first = bodies[0] ?? null;
      return this.accept(
        t,
        first,
        !!last &&
          (!this.last || (!!first && distance(first, last) > Math.max(0.5, 3 * last.length))),
      );
    }
    const active = motion?.share >= 0.015 ? motion : null;
    const acquire = (b) => b.stance + (active ? Math.max(0, 0.2 - distance(b, active)) : 0);
    if (!this.last || !wasCrowded) {
      const best = bodies.reduce((a, b) => {
        const margin = this.reacquire && !active && a ? 0.08 * Math.max(a.length, b.length) : 0;
        return !a || acquire(b) > acquire(a) + margin ? b : a;
      }, null);
      const reset = !!last && (!this.last || (best && distance(last, best) > 1.6 * last.length));
      return this.accept(t, best, reset);
    }

    const scale = Math.max(last.length, 0.08);
    const horizon = Math.min(dt, 0.3);
    const predicted = { x: last.x + this.vx * horizon, y: last.y + this.vy * horizon };
    // Chain local pixel motion across a short pose gap. A disconnected
    // region cannot attract the old trajectory to a remote bystander.
    const reference = this.guide && t - this.guide.t <= 0.4 + 1e-6 ? this.guide : last;
    if (active && distance(active, reference) < Math.min(0.32, 2.3 * scale)) {
      this.guide = { ...active, t };
    }
    const ranked = [];
    for (const body of bodies) {
      const support =
        active &&
        distance(body, active) < 1.5 * scale &&
        (this.guide?.t === t || distance(predicted, active) < 2 * scale);
      const step = distance(body, last);
      // Do not use motion next to an already visible, stationary competitor
      // to justify jumping to that competitor when the target disappears.
      if (
        step > 1.6 * scale &&
        this.others.some((p) => t - p.t <= 1.6 && distance(p, body) < 0.5 * p.length)
      )
        continue;
      const radius = Math.min(0.36, scale * (0.85 + 4 * dt));
      // Permit rapid motion only with independent pixel evidence. Once a
      // competitor has been seen, do not jump across an empty gap to it.
      if (step > radius && !(support && step < Math.min(0.55, 4 * scale))) continue;
      const cost =
        distance(body, predicted) +
        0.35 * Math.abs(body.length - last.length) +
        (active ? 0.25 * Math.min(distance(body, active), 2 * scale) : 0);
      ranked.push({ body, cost });
    }
    ranked.sort((a, b) => a.cost - b.cost);
    if (ranked.length > 1 && ranked[1].cost - ranked[0].cost < 0.12 * scale) {
      this.challenger = null;
      this.guide = null;
      this.ambiguous = true;
      return { body: null, reset: false };
    }
    const best = ranked[0]?.body;
    // Switch only after repeated localized motion next to another person
    // while the current one is visible, upright and stationary.
    const challenger =
      active &&
      best &&
      best.up > 0.82 &&
      distance(best, last) < 0.3 * scale &&
      distance(active, best) > 2 * scale &&
      bodies.find(
        (p) => p !== best && distance(p, active) < p.length && distance(best, p) > 2 * scale,
      );
    if (
      challenger &&
      this.challenger &&
      t - this.challenger.t <= 0.4 &&
      distance(this.challenger, challenger) < scale
    )
      return this.accept(t, challenger, true);
    this.challenger = challenger ? { ...challenger, t } : null;
    return this.accept(t, best ?? null, false);
  }

  accept(t, body, reset) {
    if (reset) this.challenger = null;
    if (reset || body) this.guide = null;
    if (!body) return { body: null, reset };
    const dt = this.last ? t - this.last.t : Infinity;
    const velocity = (k) =>
      !reset && dt > 0 && dt <= 0.4 ? Math.max(-1, Math.min(1, (body[k] - this.last[k]) / dt)) : 0;
    this.vx = velocity('x');
    this.vy = velocity('y');
    this.last = { ...body, t };
    return { body, reset };
  }
}
