// Extra evidence after 0.10. Distances use frame height, times use the video clock.
const eps = 1e-6;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (p, m, r) => m && distance(p, m) <= r;
function stable(a, b) {
  return (
    a &&
    b &&
    a.up > 0.85 &&
    b.up > 0.88 &&
    distance(a, b) < 0.45 * b.length &&
    a.length > 0.6 * b.length &&
    a.length < 1.55 * b.length
  );
}
function active(m) {
  return m && m.share >= 0.018;
}
function event(mode, start, at, detail) {
  return { kind: 'fall', mode, start, at, detail };
}

// A back fall seen along the body axis can look almost upright, then
// inverted. Two moving inverted samples can still confirm a landing when
// the person was first acquired during the fall. Do not infer a chair.
function backFall(rows) {
  const { body: b, motion: m, t } = rows.at(-1);
  const prev = rows.at(-2);
  if (!prev || !active(m) || !active(prev.motion)) return;
  if (
    b &&
    prev.body &&
    b.up < -0.55 &&
    prev.body.up < -0.55 &&
    m.share >= 0.035 &&
    prev.motion.share >= 0.04 &&
    (b.knee?.y < b.hip.y - 0.15 * b.length || b.ankle?.y < b.hip.y - 0.3 * b.length) &&
    Math.abs(b.x - prev.body.x) < 0.4 * b.length &&
    distance(b, prev.body) < 0.8 * b.length &&
    near(b, m, 1.35 * b.length) &&
    near(prev.body, prev.motion, 1.35 * prev.body.length) &&
    t - prev.t >= 0.12 - eps
  )
    return event(
      'backward',
      prev.t,
      t,
      'Hai mẫu liên tiếp có vai thấp hơn hông kèm chuyển động mạnh. Kiểm tra khả năng ngã ngửa.',
    );
  for (let i = rows.length - 3; i >= 0; i--) {
    const { body: p, t: start } = rows[i];
    if (!p || p.up < 0.86 || t - start > 1.4 + eps) continue;
    const L = p.length,
      anchor = stable(rows[i - 1]?.body, p);
    const seated = anchor && p.knee && Math.abs(p.knee.y - p.hip.y) < 0.45 * L;
    const low =
      b &&
      b.shoulder.y - p.shoulder.y >= 1.05 * L &&
      b.hip.y - p.hip.y >= 0.35 * L &&
      near(b, m, 1.35 * L);
    if (
      seated &&
      low &&
      b.up < 0.5 &&
      Math.abs(b.x - p.x) > 0.55 * L &&
      Math.abs(b.x - p.x) < 2.8 * L &&
      prev.body &&
      prev.body.y - p.y > 0.35 * L &&
      near(prev.body, prev.motion, 1.3 * L) &&
      distance(prev.body, b) < 1.4 * L &&
      m.y > p.hip.y
    )
      return event(
        'seated',
        start,
        t,
        'Từ tư thế gập gối, vai đổ sang bên và hông hạ thấp. Kiểm tra khả năng ngã từ ghế.',
      );
    // Require a narrow downward trajectory over multiple distinct changes.
    // The center and the upper boundary must descend together, including
    // when the subject disappears near the bottom of the frame.
    if (
      m.share < 0.035 ||
      prev.motion.share < 0.03 ||
      Math.abs(m.x - p.x) > 1.35 * L ||
      m.y - p.y < Math.max(0.19, 1.45 * L) ||
      m.top - p.shoulder.y < 0.85 * L ||
      m.y < prev.motion.y - 0.45 * L ||
      distance(m, prev.motion) > 1.25 * L
    )
      continue;
    const moving = rows
      .slice(i + 1)
      .filter((r) => active(r.motion) && Math.abs(r.motion.x - p.x) < 1.45 * L);
    const first = moving[0]?.motion;
    if (
      moving.length < 3 ||
      first.y > p.y + 1.05 * L ||
      m.y - first.y < 0.8 * L ||
      m.top - first.top < 0.5 * L
    )
      continue;
    const aligned = (r) =>
      r.body &&
      near(r.body, r.motion, 1.4 * L) &&
      Math.abs(r.body.x - p.x) < 1.15 * L &&
      r.body.y - p.y > 0.5 * L;
    const linked = moving.filter(aligned);
    if (!linked.length) continue;
    const obscured =
      !b &&
      anchor &&
      rows.at(-1).candidates <= 1 &&
      t - linked.at(-1).t <= 0.4 + eps &&
      m.y - p.y > 1.8 * L;
    const compressed =
      b &&
      Math.abs(b.x - p.x) < 0.85 * L &&
      (!b.ankle || b.ankle.y - b.hip.y < 0.55 * L) &&
      linked.length >= 2 &&
      b.y - p.y > 1.55 * L;
    if (obscured || (low && (b.up < 0.4 || compressed)))
      return event(
        'axial',
        start,
        t,
        'Vùng chuyển động hạ sâu theo trục thân. Hãy kiểm tra cảnh ngã ngửa hoặc trượt khỏi ghế.',
      );
  }
}

// Strong expansion toward the lens can precede, or briefly replace, a
// usable pose. Compare one connected foreground with consecutive frame
// differences. Neither signal alone is sufficient, nor is missing a pose.
function expansion(rows) {
  const { t, shape: s, motion: m } = rows.at(-1);
  if (
    !s ||
    !m ||
    s.share < 0.032 ||
    s.length < 0.5 ||
    s.elongation < 2.1 ||
    Math.abs(s.angle) > 24 ||
    m.share < 0.042 ||
    Math.abs(m.x - s.x) > 0.14 ||
    m.y - s.y < 0.025 ||
    m.y - s.y > 0.32
  )
    return;
  let fast = false,
    linked = false,
    changes = 1;
  for (let i = rows.length - 2; i >= 0; i--) {
    const { t: start, shape: q, motion: u, body } = rows[i],
      next = rows[i + 1];
    if (
      t - start > 1 + eps ||
      !u ||
      !q ||
      q.share < 0.009 ||
      Math.abs(q.x - s.x) > 0.14 ||
      q.y > s.y + 0.03 ||
      Math.abs(u.x - q.x) > 0.24 ||
      Math.abs(q.angle) > 40 ||
      next.motion.y < u.y - 0.055
    )
      break;
    if (next.motion.y - u.y >= Math.max(0.1, 0.42 * (next.t - start))) fast = true;
    if (body && body.up > 0.75 && distance(body, q) < 0.18) linked = true;
    if (active(u)) changes++;
    if (
      fast &&
      linked &&
      changes >= 3 &&
      m.y - u.y >= 0.2 &&
      m.top - u.top >= 0.105 &&
      s.length - q.length >= 0.15 &&
      s.y - q.y >= 0.09 &&
      s.share >= q.share * 1.35 &&
      t - start >= 0.24 - eps
    )
      return event(
        'expansion',
        start,
        t,
        'Vùng thân mở rộng và hạ nhanh về phía camera. Kiểm tra đoạn người mất thăng bằng.',
      );
  }
}

// Look for rapid loss of support without a long low-pose dwell.
function abrupt(rows) {
  const { body: b, motion: m, t } = rows.at(-1);
  if (!b || !m || m.share < 0.035) return;
  for (let i = rows.length - 3; i > 0; i--) {
    const { body: p, t: start } = rows[i];
    if (t - start > 1 + eps) break;
    if (!stable(rows[i - 1].body, p) || !p.knee || p.knee.y - p.hip.y < 0.45 * p.length) continue;
    const L = p.length;
    if (
      b.length < 0.45 * L ||
      b.length > 1.6 * L ||
      b.y - p.y < 1.02 * L ||
      b.shoulder.y - p.shoulder.y < 1.08 * L ||
      b.hip.y - p.hip.y < 0.84 * L ||
      b.hip.y < p.knee.y - 0.05 * L ||
      Math.abs(b.x - p.x) > 2.6 * L ||
      !near(b, m, 1.25 * L) ||
      m.top < p.shoulder.y + 0.12 * L ||
      m.y - p.y < 0.82 * L
    )
      continue;
    if (b.ankle && b.ankle.y - b.hip.y > 0.4 * L) continue;
    let fast = false,
      valid = true,
      steps = 0;
    for (let k = i + 1; k < rows.length; k++) {
      const { body: q, t: at, motion } = rows[k],
        prev = rows[k - 1];
      if (!q || distance(q, prev.body) > 1.9 * L || q.y < prev.body.y - 0.23 * L) {
        valid = false;
        break;
      }
      const dy = (q.y - prev.body.y) / L;
      if (active(motion) && dy > 0.07 && near(q, motion, 1.6 * L)) {
        steps++;
        if (dy >= Math.max(0.38, 2.2 * (at - prev.t))) fast = true;
      }
    }
    if (!fast || !valid || steps < 2) continue;
    const sideways = Math.abs(b.x - p.x) > 0.55 * L;
    if (!sideways && (b.y - p.y < 1.35 * L || m.y - p.y < 1.65 * L)) continue;
    return event(
      'rapid',
      start,
      t,
      'Vai và hông hạ đột ngột qua mức gối lúc đứng, kèm chuyển động mạnh. Hãy xem lại đoạn này.',
    );
  }
}
export class SeatRule {
  history = [];
  last = -Infinity;
  added = -Infinity;
  constructor({ seat = true, rapid = true } = {}) {
    this.seat = seat;
    this.rapid = rapid;
  }
  step(
    t,
    { body, motion, shape, reset, events, candidates = 0, pending = false, cleared = false },
  ) {
    const prev = this.clock;
    this.clock = t;
    if (reset || (prev != null && (t - prev > 0.4 + eps || t <= prev))) {
      this.history = [];
      this.last = this.added = -Infinity;
    }
    const incoming = events.some((e) => e.kind === 'fall');
    if (incoming) {
      this.history = [];
      if (t - this.added < 1.6 - eps) return events.filter((e) => e.kind !== 'fall');
      this.last = t;
      return events;
    }
    if (pending || cleared || t - this.last < 2.4 - eps) {
      this.history = [];
      return events;
    }
    this.history = this.history.filter((r) => t - r.t <= 1.8 + eps);
    this.history.push({ body, motion, shape, t, candidates });
    const alert =
      (this.seat && (backFall(this.history) || expansion(this.history))) ||
      (this.rapid && abrupt(this.history));
    if (!alert) return events;
    this.history = [];
    this.last = this.added = t;
    return [alert, ...events];
  }
}
