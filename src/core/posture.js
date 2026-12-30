import { torso } from './fall.js';

// Coordinates in frame heights. Missing or occluded limbs are never synthesized.
export function posture(points, aspect) {
  if (!Number.isFinite(aspect) || aspect <= 0) return null;
  const body = torso(points, aspect);
  if (!body || !Number.isFinite(body.length)) return null;
  function center(i) {
    const pair = [points[i], points[i + 1]].filter(
      (p) => p?.visibility >= 0.45 && Number.isFinite(p.x + p.y),
    );
    if (!pair.length) return null;
    return {
      x: (aspect * pair.reduce((s, p) => s + p.x, 0)) / pair.length,
      y: pair.reduce((s, p) => s + p.y, 0) / pair.length,
    };
  }
  return {
    ...body,
    shoulder: center(11),
    hip: center(23),
    knee: center(25),
    ankle: center(27),
    wrist: center(15),
  };
}

const gap = 0.4 + 1e-6;
function standing(a, b) {
  return (
    a.up >= 0.9 &&
    b.up >= 0.9 &&
    Math.abs(a.y - b.y) < 0.22 * b.length &&
    Math.abs(a.x - b.x) < 0.6 * b.length &&
    b.knee &&
    b.knee.y - b.hip.y >= 0.5 * b.length
  );
}

// A sharp drop can leave an apparently vertical torso. Require a moving
// descent, two observations of bent legs, then continued low shoulders/hips.
function collapse(history) {
  const last = history.at(-1);
  for (let i = history.length - 2; i > 0; i--) {
    const ref = history[i],
      p = ref.body,
      L = p.length;
    if (!standing(history[i - 1].body, p)) continue;
    let first,
      compressed = 0,
      fast = false;
    for (let j = i + 1; j < history.length; j++) {
      const { t, body: b, motion } = history[j];
      if (
        Math.abs(b.x - history[j - 1].body.x) > 1.5 * L ||
        b.length < 0.45 * L ||
        b.length > 1.7 * L
      )
        break;
      if (!first && motion && Math.hypot(b.x - motion.x, b.y - motion.y) < L) {
        // A gradual squat can also cover a large distance in 0.4 s.
        // Require both appreciable displacement and two torso lengths per second.
        for (let k = j - 1; k >= i && t - history[k].t <= gap; k--) {
          if (b.y - history[k].body.y >= Math.max(0.5, 2 * (t - history[k].t)) * L) fast = true;
        }
      }
      const hips = (b.hip.y - p.hip.y) / L,
        shoulders = (b.shoulder.y - p.shoulder.y) / L;
      if (!first) {
        if (t - ref.t > 1 + 1e-6) break;
        if (!fast || hips < 0.9 || shoulders < 1.05) continue;
        first = t;
      }
      if (hips < 0.75 || shoulders < 0.9) break;
      if (
        b.knee &&
        Math.abs(b.knee.y - b.hip.y) <= 0.45 * L &&
        (!b.ankle || b.ankle.y - b.hip.y < 1.1 * L)
      )
        compressed++;
      if (t === last.t && t - first >= 0.4 - 1e-6 && compressed >= 2)
        return {
          kind: 'fall',
          mode: 'collapse',
          start: ref.t,
          at: t,
          detail:
            'Vai và hông hạ nhanh, hông gần ngang gối rồi thân giữ thấp. Xem lại để phân biệt với quỳ hoặc ngồi.',
        };
    }
  }
}

// A bend is ambiguous only if the person reaches down over planted feet.
// Never cancel on a missing joint, a single upright frame or a deeper drop.
function bending(history) {
  const { body: b, t } = history.at(-1);
  if (!b.wrist || !b.ankle || !b.knee || b.up < 0 || b.up > 0.6) return;
  for (let i = history.length - 2; i > 0; i--) {
    const { body: p, t: before } = history[i],
      L = p.length;
    if (t - before > 1.4) break;
    if (
      standing(history[i - 1].body, p) &&
      p.ankle &&
      Math.hypot(b.ankle.x - p.ankle.x, b.ankle.y - p.ankle.y) < 0.4 * L &&
      Math.abs(b.x - p.x) < 0.45 * L &&
      b.wrist.y >= b.knee.y - 0.1 * L &&
      b.hip.y - p.hip.y < 0.85 * L &&
      b.ankle.y - b.hip.y > 0.65 * L &&
      b.shoulder.y - p.shoulder.y >= L
    )
      return p;
  }
}

export class PostureRule {
  history = [];
  pending = null;
  lastAlert = -Infinity;
  held = 0;
  returned = 0;
  constructor({ knees = true, pickup = true } = {}) {
    this.knees = knees;
    this.pickup = pickup;
  }

  step(t, { body, motion, events, reset }, end = false) {
    const prev = this.history.at(-1);
    const interrupted = reset || !body || (prev && t - prev.t > gap);
    if (interrupted) this.history = [];
    if (reset) this.lastAlert = -Infinity;
    this.history = this.history.filter((r) => t - r.t <= 1.8 + 1e-6);
    if (body) this.history.push({ t, body, motion });
    const result = events.filter((e) => e.kind !== 'fall');
    let alert = events.find((e) => e.kind === 'fall');
    if (!reset && t - this.lastAlert < 1.2 - 1e-6) return result;
    if (this.pending) {
      const { ref: p, event } = this.pending,
        L = p.length;
      if (
        !interrupted &&
        !alert &&
        body.hip.y - p.hip.y < 0.9 * L &&
        Math.abs(body.x - p.x) < 0.65 * L &&
        t - event.at <= 1 + 1e-6
      ) {
        const up =
          body.up >= 0.9 &&
          Math.abs(body.shoulder.y - p.shoulder.y) < 0.45 * L &&
          Math.abs(body.hip.y - p.hip.y) < 0.35 * L;
        this.pending.streak = up ? this.pending.streak + 1 : 0;
        if (this.pending.streak >= 2) {
          this.returned++;
          this.pending = null;
          this.history = [];
          return result;
        }
        if (!end && t - event.at < 1 - 1e-6) return result;
      }
      alert = { ...event, at: t, detail: event.detail + ' Chưa thấy người đứng ổn định trở lại.' };
      this.pending = null;
    } else if (alert?.mode === 'descent' && this.pickup && body && !end) {
      const ref = bending(this.history);
      if (ref) {
        this.held++;
        this.pending = { ref, event: alert, streak: 0 };
        return result;
      }
    }
    if (!alert && this.knees && body) alert = collapse(this.history);
    if (alert) {
      if (!reset) {
        this.lastAlert = t;
        this.history = [];
      }
      result.unshift(alert);
    }
    return result;
  }
}
