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
// Require corroborating signals before bypassing the normal one-sample wait.
// Coordinates and motion share use units of image height and area respectively.
export function rapidDescent(rows, confidence, person, prior) {
  const { t, motion: m, shape } = rows.at(-1);
  if (!m || m.share < 0.018) return;
  const trail = rows.filter(
    (r) => r.motion && t - r.t <= 0.8 + 1e-6 && Math.abs(m.x - r.motion.x) < 0.28,
  );
  if (trail.length < 2) return;
  const start = trail.reduce((a, b) => (a.motion.y < b.motion.y ? a : b));
  const drop = m.y - start.motion.y,
    edge = m.top - start.motion.top;
  const tilt = Math.abs(shape?.angle ?? 0);
  const pose = person?.score ?? 0;
  const flat = person?.body.up < 0.35;
  const local = person ?? prior;
  const evidence = {
    dropPct: Math.round(100 * drop),
    spanMs: Math.round(1000 * (t - start.t)),
    poseVisible: !!person,
  };
  if (drop < 0.085 || t - start.t < 0.18) return;
  if (local && pose >= 0.65 && confidence >= 0.78 && edge >= 0.07)
    return { ...evidence, cue: 'fusion' };
  if (person?.body.up > 0.88 && pose < 0.4) return;
  if (flat && pose >= 0.55 && tilt >= 40 && drop >= 0.14 && edge >= 0.1)
    return { ...evidence, cue: 'tilt' };
  if (
    flat &&
    confidence >= 0.75 &&
    drop >= 0.15 &&
    trail.some((r) => r.motion.top - start.motion.top >= 0.12)
  )
    return { ...evidence, cue: 'tilt' };
  if (flat && confidence >= 0.55 && edge >= 0.09 && drop >= 0.14)
    return { ...evidence, cue: 'tilt' };
  if (local && tilt >= 42 && edge >= 0.13 && drop >= 0.15 && confidence >= 0.5)
    return { ...evidence, cue: 'rotation' };
  if (!person && prior && confidence >= 0.9 && drop >= 0.2 && m.share >= 0.04)
    return { ...evidence, cue: 'gap' };
  if (confidence >= 0.9 && edge >= 0.08 && (tilt >= 45 || (local && drop >= 0.14)))
    return { ...evidence, cue: 'descent' };
  if (trail.length < 3 || m.share < 0.032 || edge < 0.15 || drop < 0.19 || confidence < 0.5) return;
  // Require smooth, compact descent if pose vanished, especially for a
  // seated person whose torso may never have been detected.
  const path = trail.filter((r) => r.t >= start.t);
  if (
    path.length < 3 ||
    path.some(
      (r, i) =>
        i &&
        (r.motion.y < path[i - 1].motion.y - 0.03 ||
          Math.abs(r.motion.x - path[i - 1].motion.x) > 0.14),
    )
  )
    return;
  if (local || (confidence >= 0.68 && path.length >= 4 && drop >= 0.26 && edge >= 0.18))
    return { ...evidence, cue: 'rapid' };
}

export class SceneDescent {
  window = new DescentWindow();
  seen = -Infinity;
  crowded = -Infinity;
  recent = new Map();
  constructor(model, threshold, enhanced = true) {
    this.enhanced = enhanced;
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
    if (this.enhanced) {
      for (const [id, r] of this.recent) if (t - r.t > 1.2) this.recent.delete(id);
      for (const person of people) this.recent.set(person.id, { person, t });
    }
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
      this.enhanced &&
      observation.motion &&
      t - this.seen <= 1.6 &&
      latest.x / aspect >= 0.13 &&
      latest.x / aspect <= 0.87
    ) {
      const { ambiguous, person } = matchMotion(people, latest);
      const nearby = [...this.recent.values()].filter(
        (r) => r.t < t && Math.abs(r.person.body.x - latest.x) < 0.28,
      );
      const prior = nearby.length === 1 ? nearby[0].person : undefined;
      const evidence = !ambiguous && rapidDescent(this.window.rows, confidence, person, prior);
      if (
        evidence &&
        !(this.last && t - this.last.t < 3 && Math.abs(this.last.x - latest.x) < 0.45)
      ) {
        const track = person ?? prior;
        if (track && t - track.alert < 3) return;
        // A missing ID stays anonymous. Only this same track, if it
        // returns, inherits the cooldown. Never silence a different ID.
        if (track) track.alert = t;
        this.last = { t, x: latest.x };
        events.push({
          kind: 'fall',
          at: t,
          id: person?.id,
          x: latest.x / aspect,
          rest: person?.rest,
          score: confidence,
          source: 'motion',
          evidence,
        });
        return;
      }
    }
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
    else if (this.enhanced && pending.candidate == null) {
      const recent = [...this.recent.values()].filter(
        (r) => r.t < t && Math.abs(r.person.body.x - x) < 0.28,
      );
      if (recent.length === 1) recent[0].person.alert = t;
    }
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
