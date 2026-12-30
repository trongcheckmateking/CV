import { distance } from './people-search.js';
import { SeatRule } from './seat.js';
import { FallRule } from './fall.js';
import { PostureRule } from './posture.js';
import { StabilityRule } from './stability.js';
import { KneeRule } from './knee.js';

const epsilon = 1e-6;
const clamp = (v) => Math.min(1, Math.max(-1, v));
const valid = (b) =>
  b && Number.isFinite(b.x + b.y + b.length + b.up) && b.length >= 0.055 && b.shoulder && b.hip;
const scale = (b) => Math.max(0.09, b.length);

function cost(track, b, t, m) {
  const a = track.last,
    dt = t - track.at,
    // The projected torso can shrink abruptly when a person turns.
    L = Math.min(1.5 * scale(a), Math.max(scale(a), (scale(a) + scale(b)) / 2));
  const horizon = Math.min(0.3, dt);
  const ahead = { x: a.x + track.vx * horizon, y: a.y + track.vy * horizon };
  const step = distance(a, b);
  const moving = m && m.share >= 0.015 && distance(m, b) < Math.max(0.18, 1.5 * L);
  if (
    step > Math.min(0.39, L * (0.8 + 4 * dt)) &&
    !(moving && step < Math.min(0.42, 3 * L) && Math.abs(a.x - b.x) < 1.5 * L)
  )
    return Infinity;
  const drift = Math.abs(a.length - b.length);
  return (0.62 * distance(ahead, b) + 0.38 * step + 0.3 * drift) / L + 0.07 * Math.abs(a.up - b.up);
}

// At most two tracks and five measurements. Enumerate joint assignments
// including misses, rather than handing the same pose to two independent pickers.
function assign(tracks, bodies, t, motion) {
  const choices = [];
  function next(indices, total) {
    const track = tracks[indices.length];
    if (!track) {
      choices.push({ indices, total });
      return;
    }
    next([...indices, -1], total + 2.8);
    for (let j = 0; j < bodies.length; j++) {
      if (indices.includes(j)) continue;
      const c = cost(track, bodies[j], t, motion);
      if (c < 2.8) next([...indices, j], total + c);
    }
  }
  next([], 0);
  choices.sort((a, b) => a.total - b.total);
  const best = choices[0];
  const tied = choices.filter((q) => q.total - best.total < 0.09);
  return best.indices.map((j, i) => (tied.some((q) => q.indices[i] !== j) ? -2 : j));
}

class Person {
  constructor(id) {
    this.id = id;
    this.at = -Infinity;
    this.vx = this.vy = this.activity = 0;
    this.resetRules();
  }
  resetRules() {
    this.fall = new FallRule({ stablePose: true });
    this.posture = new PostureRule();
    this.stability = new StabilityRule();
    this.knee = new KneeRule();
    this.seat = new SeatRule();
    this.history = [];
  }
  observe(t, b) {
    const dt = t - this.at;
    this.body = b;
    if (!b) return;
    const speed = (k) => (dt <= 0.4 + epsilon ? clamp((b[k] - this.last[k]) / dt) : 0);
    this.vx = speed('x');
    this.vy = speed('y');
    this.last = b;
    this.at = t;
  }
  step(t, motion, shape, other, end) {
    const body = this.body;
    const row = { body, motion, shape, candidates: body ? 1 : 0 };
    this.history = this.history.filter((p) => t - p.t <= 1.6 + epsilon);
    this.history.push({ t, body, motion, other });
    const basic = this.fall.push(t, body);
    row.events = basic ? [basic] : [];
    row.events = this.posture.step(t, row, end);
    row.events = this.stability.step(t, row, end);
    row.events = this.knee.step(t, row, end);
    row.pending = !!this.knee.pending;
    row.cleared = this.knee.cleared != null;
    const event = this.seat.step(t, row).find((e) => e.kind === 'fall');
    // A single extra detection or a long-gone bystander is insufficient.
    const shared = this.history.filter((p) => p.other);
    if (
      !event ||
      !shared.some(
        (r, i) => i > 0 && r.t - shared[i - 1].t <= 0.4 + epsilon && t - r.t <= 0.6 + epsilon,
      )
    )
      return;
    // Supplement the existing scene alarm only with corroborated per-person
    // evidence. Motion alone cannot turn a stationary bystander into a fall.
    const poses = this.history.filter((p) => p.body);
    if (poses.length < 3) return;
    const last = poses.at(-1);
    const standing = poses.find(
      (p) => p.body.up > 0.78 && last.body.y - p.body.y > 0.65 * scale(p.body),
    );
    if (!standing || t - last.t > 0.4 + epsilon) return;
    const tilting = event.mode === 'tilt' && poses.filter((p) => p.body.up < 0.54).length >= 2;
    if (!tilting && this.history.filter((p) => p.motion?.share >= 0.015).length < 2) return;
    return { ...event, person: this.id, detail: 'Quỹ đạo #' + this.id + ' · ' + event.detail };
  }
}

function owner(tracks, region, limit) {
  if (!region) return;
  const ranked = tracks
    .map((p) => ({ p, d: distance(p.body ?? p.last, region) }))
    .sort((a, b) => a.d - b.d);
  const first = ranked[0];
  if (!first || first.d > limit || ranked[1]?.d - first.d < 0.035) return;
  return first.p;
}

export class PeopleTracker {
  tracks = [];
  serial = 0;
  clock = -Infinity;
  constructor(capacity = 2) {
    if (![1, 2].includes(capacity)) throw Error('Chỉ bám một hoặc hai người.');
    this.capacity = capacity;
  }
  step(t, { bodies, motion, shape }, end = false) {
    if (!Number.isFinite(t) || t < 0) throw Error('Sai mốc video.');
    const dt = t - this.clock;
    if (dt <= 0 || dt > 0.4 + epsilon) this.tracks = [];
    this.clock = t;
    this.tracks = this.tracks.filter((p) => t - p.at <= 0.8 + epsilon);
    const unique = [];
    for (const b of bodies) {
      if (valid(b) && !unique.some((a) => distance(a, b) < 0.45 * Math.min(scale(a), scale(b))))
        unique.push(b);
    }
    const indices = assign(this.tracks, unique, t, motion);
    let ambiguous = false;
    for (const [i, p] of this.tracks.entries()) {
      if (indices[i] === -2) {
        ambiguous = true;
        p.resetRules();
      }
      p.observe(t, unique[indices[i]] ?? null);
    }
    const rank = (b) =>
      b.length * (0.6 + Math.max(0, b.up)) + (motion ? Math.max(0, 0.3 - distance(b, motion)) : 0);
    const fresh = unique.filter((_, i) => !indices.includes(i)).sort((a, b) => rank(b) - rank(a));
    for (const b of fresh) {
      if (ambiguous || this.tracks.length >= this.capacity) break;
      // Don't create a new identity beside a missed track that still owns this area.
      if (this.tracks.some((p) => !p.body && distance(p.last, b) < 0.75 * scale(p.last))) continue;
      const p = new Person(++this.serial);
      p.observe(t, b);
      this.tracks.push(p);
    }
    const moving = owner(this.tracks, motion, 0.34);
    const outline = owner(this.tracks, shape, 0.32);
    // Use the same distinct-candidate gate in the one-track control.
    const multiple = unique.length > 1;
    const events = [];
    for (const p of this.tracks) {
      const local = p === moving ? motion : null;
      p.activity *= Math.exp(-Math.max(0, dt) / 0.65);
      if (local) p.activity += Math.min(1, local.share * 30);
      if (p.body) p.activity += 0.28 * Math.max(0, p.vy);
      const e = p.step(t, local, p === outline ? shape : null, multiple && !!p.body, end);
      if (e) events.push(e);
    }
    const visible = this.tracks
      .filter((p) => p.body)
      .map((p) => ({ id: p.id, body: p.body, index: bodies.indexOf(p.body) }));
    const best = this.tracks
      .slice()
      .sort((a, b) => b.activity - a.activity || Number(!!b.body) - Number(!!a.body))[0];
    const primary = events[0]?.person ?? best?.id;
    return { visible, primary, events, ambiguous };
  }
}

// Retain the original scene-level detector as fallback. Do not attribute an
// unlocalized event to the most visible person. A scene alert can duplicate
// one new track alert, never both distinct people at the same time.
export class PeopleMonitor {
  constructor(capacity = 2) {
    this.tracker = new PeopleTracker(capacity);
    this.recent = [];
  }
  step(t, frame, end = false) {
    const result = this.tracker.step(t, frame, end);
    if (t <= this.clock || t - this.clock > 0.4 + epsilon) this.recent = [];
    this.clock = t;
    this.recent = this.recent.filter((r) => t - r.at < 2.4 - epsilon);
    const scene = frame.events.filter((e) => e.kind === 'fall');
    // Only use this association for duplicate suppression. The original alarm
    // can rely on global motion, so it does not receive an identity in the UI.
    const match =
      frame.selected && result.visible.find((p) => distance(p.body, frame.selected) < 0.05);
    const accepted = result.events.filter((e) => !this.recent.some((r) => r.id === e.person));
    for (const e of accepted) this.recent.push({ at: t, id: e.person, tracked: true });
    if (
      !result.events.length &&
      !this.recent.some((r) => r.tracked && (!match || r.id === match.id))
    ) {
      accepted.push(...scene);
      if (scene.length) this.recent.push({ at: t, id: match?.id });
    }
    return { ...result, events: [...accepted, ...frame.events.filter((e) => e.kind !== 'fall')] };
  }
}
