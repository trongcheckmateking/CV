// Coordinates are measured in frame heights. No inferred or filled-in joints.
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const eps = 1e-6;
function standing(a, b) {
  return (
    a &&
    b &&
    a.up >= 0.88 &&
    b.up >= 0.9 &&
    distance(a, b) < 0.45 * b.length &&
    b.knee &&
    b.knee.y - b.hip.y > 0.45 * b.length
  );
}

// After a fall to the knees the lower legs may leave the field of view.
// Track the downward motion through a short pose gap, then require a low
// landing corroborated by poses or by persistent movement toward the floor.
function landing(history) {
  const last = history.at(-1);
  for (let i = history.length - 3; i > 0; i--) {
    const { body: p, t: start } = history[i];
    if (last.t - start > 1.85 + eps) break;
    if (!standing(history[i - 1].body, p)) continue;
    const L = p.length;
    let prev = p,
      visible = start,
      first = null,
      low = 0,
      ground = 0,
      sweep = 0,
      fast = false,
      linked = false,
      moving = 0,
      peak = 0;
    for (let k = i + 1; k < history.length; k++) {
      const { body: b, t, motion: m, candidates } = history[k];
      if (!b && (!m || candidates > 1 || t - visible > 0.8 + eps)) break;
      const pos = b ?? m;
      if (distance(pos, prev) > 1.55 * L || (b && (b.length < 0.42 * L || b.length > 1.55 * L)))
        break;
      const dt = t - history[k - 1].t;
      const near = m && distance(m, pos) < 1.1 * L && m.share >= 0.012;
      if (near && pos.y - prev.y >= Math.max(0.28, 1.9 * dt) * L) fast = true;
      const drop = (pos.y - p.y) / L;
      if (near && drop > 0.4) moving++;
      if (near && b && drop >= 0.15) linked = true;
      // Demand consecutive, broad, low motion to support a landing
      // near the edge, where even the knees can leave the image.
      if (
        near &&
        m.share >= 0.025 &&
        m.y >= p.y + 0.68 * L &&
        m.top >= p.shoulder.y - 0.18 * L &&
        Math.abs(m.x - p.x) >= 0.5 * L
      )
        sweep++;
      else sweep = 0;
      if (b) visible = t;
      prev = pos;
      if (first === null) {
        if (t - start > 1.25 + eps) break;
        if (drop < 0.7 || !fast || !near) continue;
        first = t;
      }
      if (
        drop < 0.56 ||
        (b && (b.hip.y - p.hip.y < 0.45 * L || b.shoulder.y - p.shoulder.y < 0.58 * L))
      )
        break;
      peak = Math.max(peak, drop);
      if (b && b.hip.y >= p.knee.y - 0.16 * L && (!b.knee || b.knee.y - b.hip.y < 0.8 * L)) low++;
      if (near && m.y >= p.knee.y - 0.1 * L && m.top >= p.shoulder.y - 0.12 * L) ground++;
      if (k !== history.length - 1 || moving < 2 || peak < 0.88 || t - first < 0.4 - eps) continue;
      const travel = Math.abs(pos.x - p.x) / L;
      if (travel < 0.6 || travel > 3.1) continue;
      const visibleLanding =
        low >= 2 &&
        b &&
        (b.up >= 0.5 || (b.up > 0 && sweep >= 3 && travel > 1)) &&
        (ground > 0 || b.hip.y >= p.knee.y + 0.22 * L);
      const obscured =
        !b &&
        linked &&
        ground >= 3 &&
        peak >= 1.05 &&
        travel >= 0.85 &&
        m.top >= p.shoulder.y + 0.25 * L;
      const movingLow =
        linked &&
        sweep >= 3 &&
        travel >= 0.8 &&
        (!b || (b.up > 0.5 && low > 0)) &&
        m.y >= p.y + 0.78 * L;
      if (visibleLanding || obscured || movingLow)
        return {
          kind: 'fall',
          mode: !b ? 'obscuredKnee' : 'knee',
          start,
          at: t,
          detail: !b
            ? 'Mất tư thế trong lúc hạ nhanh. Chuyển động tiếp tục sát mức gối. Hãy kiểm tra video.'
            : 'Thân hạ nhanh và lệch ngang, hông giữ thấp gần mức gối ban đầu. Hãy kiểm tra video.',
        };
    }
  }
}

// Never cancel based only on torso recovery. Check the support of
// the lower leg throughout the squat and during the return.
function planted(p, b) {
  const L = p.length;
  return (
    b?.knee &&
    b.ankle &&
    b.up >= 0.78 &&
    Math.abs(b.x - p.x) <= 0.45 * L &&
    distance(b.ankle, p.ankle) <= 0.4 * L &&
    b.ankle.y - b.hip.y > 0.25 * L &&
    b.ankle.y - b.knee.y > 0.25 * L &&
    b.hip.y - p.hip.y < 1.3 * L
  );
}
function squat(history) {
  for (let i = history.length - 3; i > 0; i--) {
    const p = history[i].body;
    if (!standing(history[i - 1].body, p) || !p.ankle) continue;
    let flexed = 0,
      valid = true;
    for (let j = i + 1; j < history.length; j++) {
      const b = history[j].body;
      if (!planted(p, b)) {
        valid = false;
        break;
      }
      if (b.hip.y - p.hip.y >= 0.65 * p.length && Math.abs(b.knee.y - b.hip.y) < 0.35 * p.length)
        flexed++;
    }
    if (valid && flexed >= 2) return p;
  }
}

export class KneeRule {
  history = [];
  pending = null;
  last = -Infinity;
  constructor({ knees = true, squats = true } = {}) {
    this.knees = knees;
    this.squats = squats;
  }
  step(t, { body, motion, reset, events, candidates = 0 }, end = false) {
    this.cleared = null;
    const broken = reset || t - (this.history.at(-1)?.t ?? t) > 0.4 + eps;
    if (broken) this.history = [];
    if (reset) this.last = -Infinity;
    this.history = this.history.filter((r) => t - r.t <= 2.5 + eps);
    this.history.push({ t, body, motion, candidates });
    const incoming = events.find((e) => e.kind === 'fall');
    const other = events.filter((e) => e.kind !== 'fall');
    if (this.pending) {
      const { event, ref: p } = this.pending;
      if (!broken && !incoming && t - event.at <= 1 + eps && planted(p, body)) {
        const up =
          body.up >= 0.9 &&
          Math.abs(body.hip.y - p.hip.y) <= 0.26 * p.length &&
          Math.abs(body.shoulder.y - p.shoulder.y) <= 0.3 * p.length &&
          body.knee.y - body.hip.y > 0.42 * p.length;
        this.pending.streak = up ? this.pending.streak + 1 : 0;
        if (this.pending.streak >= 2) {
          this.cleared = event.at;
          this.pending = null;
          this.history = [];
          return other;
        }
        if (!end && t - event.at < 1 - eps) return other;
      }
      this.pending = null;
      this.history = [];
      if (!reset) this.last = t;
      const released = {
        ...event,
        at: t,
        detail: event.detail + ' Chưa xác nhận được tư thế đứng trở lại.',
      };
      return [released, ...other];
    }
    if (t - this.last < 1.2 - eps) return other;
    if (
      incoming &&
      this.squats &&
      !end &&
      ['drop', 'collapse', 'descent'].includes(incoming.mode)
    ) {
      const ref = squat(this.history);
      if (ref) {
        this.pending = { ref, event: incoming, streak: 0 };
        return other;
      }
    }
    const alert = incoming ?? (this.knees ? landing(this.history) : null);
    if (alert) {
      this.last = t;
      this.history = [];
      return [alert, ...other];
    }
    return other;
  }
}
