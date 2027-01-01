// Only differences between consecutive frames and the largest foreground region.
// Summarise evidence even when the skeleton was lost during a rapid descent.
export class DescentWindow {
  rows = [];
  push(t, { motion, shape }) {
    this.rows = this.rows.filter((r) => t - r.t <= 1.6 + 1e-6);
    this.rows.push({ t, motion, shape });
    const recent = this.rows.filter((r) => t - r.t <= 0.8 + 1e-6);
    const moves = recent.filter((r) => r.motion);
    if (moves.length < 2 || t - moves.at(-1).t > 0.41) return;
    const x = [];
    for (const span of [recent, this.rows]) {
      const m = span.map((r) => r.motion).filter(Boolean);
      const s = span.map((r) => r.shape).filter(Boolean);
      const peak = m.reduce((a, b) => (a.share >= b.share ? a : b));
      x.push(m.length / span.length, peak.share, m.at(-1).share / peak.share);
      for (const [samples, fields] of [
        [m, [(r) => r.share, (r) => r.y, (r) => r.top, (r) => r.y - r.top]],
        [
          s,
          [
            (r) => r.share,
            (r) => r.y,
            (r) => r.length,
            (r) => Math.abs(r.angle),
            (r) => r.elongation,
          ],
        ],
      ]) {
        for (const f of fields) {
          const v = samples.map(f);
          let rise = 0,
            fall = 0;
          for (let i = 1; i < v.length; i++) {
            rise = Math.max(rise, v[i] - v[i - 1]);
            fall = Math.max(fall, v[i - 1] - v[i]);
          }
          x.push(
            v.length ? v.at(-1) - v[0] : 0,
            rise,
            fall,
            v.length ? Math.max(...v) - Math.min(...v) : 0,
          );
        }
        const hor = samples.map((r) => r.x);
        x.push(hor.length ? Math.max(...hor) - Math.min(...hor) : 0);
      }
      const last = s.at(-1);
      x.push(
        last ? Math.abs(last.angle) : 0,
        last?.elongation ?? 0,
        last?.share ?? 0,
        last?.length ?? 0,
      );
    }
    return x;
  }
}

export function descentScore(features, model) {
  if (!features) return 0;
  let z = model.bias;
  for (let node of model.trees) {
    while (Array.isArray(node)) node = node[Math.fround(features[node[0]]) <= node[1] ? 2 : 3];
    z += node;
  }
  return 1 / (1 + Math.exp(-z));
}

// The foreground is scene-level evidence. Never use it to pick between people.
// Cooldown only reconciles this auxiliary cue with nearby pose detections.
function matchMotion(people, { x, y }) {
  const local = people.filter((p) => Math.abs(p.body.x - x) < 0.35);
  const p = local[0];
  return {
    ambiguous: local.length > 1,
    person: p && Math.hypot(p.body.x - x, p.body.y - y) < 1.6 * p.body.length ? p : null,
  };
}
export class SceneDescent {
  window = new DescentWindow();
  seen = -Infinity;
  crowded = -Infinity;
  constructor(model, threshold) {
    this.model = model;
    this.threshold = threshold;
  }
  combine(t, people, events, observation, aspect) {
    const features = this.window.push(t, observation);

    // In a wide view a single global motion centroid can fall between
    // two separate tracks. Leave their independent pose alerts intact.
    if (aspect >= 1.36 && people.length > 1) this.crowded = t;
    if (t - this.crowded <= 1.6) {
      this.pending = undefined;
      return;
    }
    if (people.length) this.seen = t;
    const pending = this.pending;
    this.pending = undefined;
    if (events.length) {
      this.last = { t, x: events.at(-1).x * aspect };
      return;
    }
    // Allow pose to supply an ID on the next sample before raising a scene alert.
    const latest = this.window.rows.findLast((r) => r.motion)?.motion;
    const confidence = descentScore(features, this.model);
    if (
      confidence >= this.threshold &&
      t - this.seen <= 1.6 &&
      latest.x / aspect >= 0.13 &&
      latest.x / aspect <= 0.87
    ) {
      const match = matchMotion(people, latest);
      this.pending = {
        t,
        ...latest,
        score: confidence,
        candidate: match.ambiguous ? undefined : match.person?.id,
      };
    }
    if (!pending || t - pending.t > 0.45) return;
    const { x, score } = pending;
    if (this.last && t - this.last.t < 3 && Math.abs(this.last.x - x) < 0.45) return;
    // The torso can move well past the old centroid in one frame. Reuse
    // a unique match at the cue only if that ID is still alone in the column.
    const { ambiguous, person } = matchMotion(people, pending);
    if (ambiguous) return;
    const continuing = people.find(
      (p) => p.id === pending.candidate && Math.abs(p.body.x - x) < 0.35,
    );
    const near = continuing ?? (pending.candidate == null ? person : null);
    if (near && t - near.alert < 3) return;
    if (near) near.alert = t;
    const id = near?.id;
    this.last = { t, x };
    events.push({
      kind: 'fall',
      at: t,
      id,
      x: x / aspect,
      rest: near?.rest,
      score,
      source: 'motion',
    });
  }
}
