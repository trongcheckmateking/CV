const gap = 0.4 + 1e-6;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// A controlled squat can meet the old collapse thresholds. Only wait if
// both the torso and a visible planted ankle stay over the same base.
function supported(history, start) {
  const ref = history.find((r) => r.t === start)?.body;
  if (!ref?.ankle) return null;
  const L = ref.length;
  const low = history.filter((r) => r.t > start && r.body.hip.y - ref.hip.y >= 0.75 * L);
  if (low.length < 2 || low.at(-1) !== history.at(-1)) return null;
  return low.every(
    ({ body: b }) =>
      b.ankle &&
      b.knee &&
      b.up >= 0.88 &&
      b.hip.y - ref.hip.y <= 1.3 * L &&
      Math.abs(b.x - ref.x) < 0.45 * L &&
      distance(b.ankle, ref.ankle) < 0.27 * L &&
      b.ankle.y - b.hip.y > 0.22 * L &&
      b.knee.y <= b.ankle.y - 0.12 * L,
  )
    ? ref
    : null;
}

// Knee height can be noisy just before a person falls obliquely out of
// view. Require repeated upright evidence, large diagonal travel, a fast
// moving descent and three low observations before accepting the landing.
function plunge(history) {
  const last = history.at(-1);
  if (!last?.body.knee) return;
  for (let i = history.length - 4; i >= 1; i--) {
    const { t, body: p } = history[i],
      L = p.length;
    if (last.t - t > 1.4 + 1e-6) break;
    if (
      p.up < 0.9 ||
      !p.knee ||
      p.knee.y - p.hip.y < 0.5 * L ||
      history[i - 1].body.up < 0.9 ||
      distance(history[i - 1].body, p) > 0.45 * L ||
      Math.abs(last.body.x - p.x) < 1.2 * L
    )
      continue;
    let onset,
      low = 0,
      rapid = false;
    for (let j = i + 1; j < history.length; j++) {
      const { t: now, body: b, motion } = history[j],
        prior = history[j - 1];
      if (distance(b, prior.body) > 1.45 * L || b.length < 0.45 * L || b.length > 1.6 * L) break;
      if (
        motion &&
        distance(motion, b) < L &&
        b.y - prior.body.y >= Math.max(0.4, 2 * (now - prior.t)) * L
      )
        rapid = true;
      if (!onset && rapid && b.hip.y - p.hip.y >= 0.8 * L && b.shoulder.y - p.shoulder.y >= L)
        onset = now;
      if (!onset) continue;
      if (b.hip.y - p.hip.y < 0.75 * L || b.shoulder.y - p.shoulder.y < 0.9 * L) break;
      if (b.knee && Math.abs(b.hip.y - b.knee.y) < 0.5 * L) low++;
      if (
        now === last.t &&
        low >= 3 &&
        now - onset >= 0.4 - 1e-6 &&
        b.hip.y - p.hip.y >= 1.2 * L &&
        b.shoulder.y - p.shoulder.y >= 1.5 * L
      )
        return {
          kind: 'fall',
          mode: 'plunge',
          start: t,
          at: now,
          detail:
            'Thân hạ sâu và lệch ngang nhanh. Hông ở gần ngang gối trong nhiều mẫu. Hãy xem lại đoạn này.',
        };
    }
  }
}

export class StabilityRule {
  history = [];
  pending = null;
  last = -Infinity;
  step(t, { body, motion, reset, events }, end = false) {
    const prev = this.history.at(-1);
    const broken = reset || !body || (prev && t - prev.t > gap);
    if (broken) this.history = [];
    if (reset) this.last = -Infinity;
    this.history = this.history.filter((r) => t - r.t <= 1.8 + 1e-6);
    if (body) this.history.push({ body, t, motion });
    const result = events.filter((e) => e.kind !== 'fall');
    const incoming = events.find((e) => e.kind === 'fall');
    let alert = incoming;
    this.cleared = null;
    if (this.pending) {
      const { event, ref } = this.pending,
        L = ref.length;
      if (
        !broken &&
        !incoming &&
        t - event.at <= 1 + 1e-6 &&
        body.ankle &&
        body.up >= 0.85 &&
        Math.abs(body.x - ref.x) < 0.5 * L &&
        distance(body.ankle, ref.ankle) < 0.3 * L &&
        body.hip.y - ref.hip.y <= 1.3 * L &&
        body.ankle.y - body.hip.y > 0.2 * L
      ) {
        const up =
          body.up >= 0.9 &&
          Math.abs(body.hip.y - ref.hip.y) < 0.3 * L &&
          Math.abs(body.shoulder.y - ref.shoulder.y) < 0.35 * L;
        this.pending.streak = up ? this.pending.streak + 1 : 0;
        if (this.pending.streak >= 2) {
          this.cleared = event.at;
          this.pending = null;
          this.history = [];
          return result;
        }
        if (!end && t - event.at < 1 - 1e-6) return result;
      }
      this.pending = null;
      alert = {
        ...event,
        at: t,
        detail: event.detail + ' Chưa xác nhận được động tác đứng trở lại.',
      };
    } else {
      if (t - this.last < 1.2 - 1e-6) return result;
      if (alert?.mode === 'collapse' && !end) {
        const ref = supported(this.history, alert.start);
        if (ref) {
          this.pending = { event: alert, ref, streak: 0 };
          return result;
        }
      }
      if (!alert && body) alert = plunge(this.history);
    }
    if (alert) {
      if (!reset) {
        this.last = t;
        this.history = [];
      }
      result.unshift(alert);
    }
    return result;
  }
}
