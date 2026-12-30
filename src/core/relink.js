import { distance } from './people-search.js';
import { ReturnRule } from './return.js';

const eps = 1e-6;
// Count distinct motion observations in a corridor between measured torsos.
// Exclude frames in which another visible person could own that motion.
function supported(a, b, rows) {
  const L = Math.max(0.09, a.length, b.length);
  const dx = b.x - a.x,
    dy = b.y - a.y;
  let n = 0;
  for (const { motion: m, others } of rows) {
    if (!m || !(m.share >= 0.015)) continue;
    const u = Math.max(
      0,
      Math.min(1, ((m.x - a.x) * dx + (m.y - a.y) * dy) / (dx * dx + dy * dy + 1e-8)),
    );
    const d = distance(m, { x: a.x + u * dx, y: a.y + u * dy });
    if (d < 1.35 * L && !others.some((p) => distance(p, m) < d + 0.08) && ++n >= 2) return true;
  }
  return false;
}
function plausible(track, b) {
  const a = track.last,
    L = Math.max(0.09, a.length, b.length);
  if (
    Math.max(a.length, b.length) > 1.9 * Math.min(a.length, b.length) ||
    Math.abs(b.x - a.x) > 1.15 * L ||
    distance(a, b) > Math.min(0.46, 4.5 * L)
  )
    return false;
  const gap = track.rows.filter((r) => r.t > track.at);
  if (gap.some((r) => r.others.some((p) => Math.min(distance(p, a), distance(p, b)) < L)))
    return false;
  if (distance(a, b) < 0.5 * L && a.up > 0.8 && b.up > 0.8) return true;
  return supported(a, b, gap);
}
function inverted(b) {
  return b?.up < -0.75 && b.knee?.y < b.hip.y - 0.3 * b.length && b.ankle?.y < b.knee.y;
}
function landing(rows) {
  const b = rows.at(-1).body,
    a = rows.at(-2)?.body;
  if (!inverted(b) || !inverted(a) || distance(a, b) > 0.55 * b.length) return;
  for (const [i, r] of rows.entries()) {
    const p = r.body;
    if (
      !p ||
      p.up < 0.82 ||
      Math.abs(p.x - b.x) > 1.2 * Math.max(p.length, b.length) ||
      b.y - p.y < 1.5 * Math.max(p.length, b.length)
    )
      continue;
    const missing = rows.slice(i + 1, -2).filter((q) => !q.body);
    if (supported(p, b, missing)) return r;
  }
}

// Alias only a new raw ID after the base tracker has expired the previous one.
// Never update a detector with an interpolated pose or reuse an occupied ID.
export class RelinkRule {
  tracks = new Map();
  recent = [];
  clock = -Infinity;
  step(t, tracked, motion) {
    if (!Number.isFinite(t) || t < 0) throw Error('Sai mốc video.');
    if (t <= this.clock || t - this.clock > 0.4 + eps) {
      this.tracks.clear();
      this.recent = [];
    }
    this.clock = t;
    this.recent = this.recent.filter((r) => t - r.at < 2.4 - eps);
    for (const [raw, p] of this.tracks) {
      if (t - p.at > 1.2 + eps || (tracked.ambiguous && t - p.at > 0.8 + eps))
        this.tracks.delete(raw);
      else if (tracked.ambiguous) {
        p.rows = [];
        p.blocked = true;
      }
    }
    const fresh = tracked.visible.filter((v) => !this.tracks.has(v.id));
    const pairs = [];
    if (!tracked.ambiguous)
      for (const v of fresh)
        for (const [raw, p] of this.tracks) {
          if (p.blocked || t - p.at <= 0.8 + eps || !plausible(p, v.body)) continue;
          if (
            tracked.visible.some(
              (q) => q !== v && (q.id === raw || distance(q.body, v.body) < v.body.length),
            )
          )
            continue;
          pairs.push({ v, raw, p });
        }
    let relinked = 0;
    for (const { v, raw, p } of pairs) {
      if (pairs.some((q) => (q.v === v) !== (q.raw === raw))) {
        p.blocked = true;
        continue;
      }
      this.tracks.delete(raw);
      this.tracks.set(v.id, p);
      relinked++;
    }
    for (const v of fresh)
      if (!this.tracks.has(v.id)) this.tracks.set(v.id, { id: v.id, rows: [] });
    const stable = (raw) => this.tracks.get(raw)?.id ?? raw;
    const visible = tracked.visible.map((v) => ({ ...v, id: stable(v.id) }));
    const events = tracked.events.map((e) => {
      const id = stable(e.person);
      if (id === e.person) return e;
      return { ...e, person: id, detail: e.detail?.replace(/^Quỹ đạo #\d+/, 'Quỹ đạo #' + id) };
    });
    for (const e of events) if (e.kind === 'fall') this.recent.push(e);
    for (const p of this.tracks.values()) {
      const body = visible.find((v) => v.id === p.id)?.body;
      if (body) {
        p.at = t;
        p.last = body;
        p.blocked = tracked.ambiguous;
      }
      if (tracked.ambiguous) continue;
      p.rows = p.rows.filter((r) => t - r.t <= 1.8 + eps);
      const others = visible.filter((v) => v.id !== p.id).map((v) => v.body);
      p.rows.push({ t, body, motion, others });
      if (!body || this.recent.some((e) => e.person == null || e.person === p.id)) continue;
      const before = landing(p.rows);
      if (!before) continue;
      const event = {
        kind: 'fall',
        mode: 'landing',
        person: p.id,
        start: before.t,
        at: t,
        detail:
          'Quỹ đạo #' +
          p.id +
          ' · Thân hạ nhanh qua đoạn mất dấu, hai mẫu liên tiếp có vai thấp hơn hông và chân ở trên.',
      };
      this.recent.push(event);
      events.push(event);
    }
    return { ...tracked, visible, primary: stable(tracked.primary), events, relinked };
  }
}

export class RecoveryRule {
  relink = new RelinkRule();
  pickup = new ReturnRule();
  step(t, tracked, frame, end = false) {
    const next = this.relink.step(t, tracked, frame.motion);
    return this.pickup.step(t, next, frame.selected, end);
  }
}
