import { distance } from './people-search.js';
const eps = 1e-6;

// Independent display IDs. Recovered poses never enter the alarm histories.
function compatible(p, b) {
  const a = p.body,
    L = Math.max(a.length, b.length);
  if (!b.shoulder || !b.hip || !(b.length >= 0.055) || L > 2.4 * Math.min(a.length, b.length))
    return false;
  if (Math.abs(a.x - b.x) > 0.72 * L || b.y - a.y < -0.5 * L || b.y - a.y > Math.min(0.4, 2.65 * L))
    return false;
  // Near-stationary, or a downward displacement after standing or descending.
  if (distance(a, b) < 0.48 * L && Math.abs(a.up - b.up) < 0.42) return true;
  if (a.up < 0.78 || b.y < a.y + 0.25 * L) return false;
  if (b.up < -0.55 && !(b.knee?.y < b.hip.y || b.ankle?.y < b.hip.y)) return false;
  return b.up > 0.7 || b.up < -0.55;
}
function distinct(b, visible) {
  return visible.every(
    (v) => distance(v.body, b) > Math.max(0.16, 1.15 * v.body.length, 1.15 * b.length),
  );
}
export class Continuity {
  history = new Map();
  clock = -Infinity;
  constructor({ search = true, join = true } = {}) {
    this.search = search;
    this.join = join;
  }
  // The base pass has priority. Only search a unique vacant area after
  // the original track expired. Never select the region from a label.
  plan(t, tracked) {
    if (!Number.isFinite(t) || t < 0) throw Error('Sai mốc video.');
    if (t <= this.clock || t - this.clock > 0.4 + eps) this.history.clear();
    this.clock = t;
    const visible = tracked.visible;
    const lost = [];
    for (const [key, p] of this.history) {
      const age = t - p.at;
      if (age > 1.2 + eps) {
        this.history.delete(key);
        continue;
      }
      if (tracked.ambiguous) p.blocked = true;
      if (visible.some((v) => v.id === key)) continue;
      if (visible.some((v) => this.history.has(v.id) && distance(v.body, p.body) < p.body.length))
        p.blocked = true;
      if (!p.blocked && p.count >= 2 && age > 0.8 + eps) lost.push([key, p]);
    }
    // Two unseen subjects can swap places without observable evidence.
    if (lost.length > 1) {
      for (const [, p] of lost) p.blocked = true;
      return { target: null, lost: [] };
    }
    const vacant = lost.filter(
      ([, p]) => !visible.some((v) => compatible(p, v.body) || distance(p.body, v.body) < 0.16),
    );
    const target =
      this.search && visible.length < 2 && vacant.length === 1 ? vacant[0][1].body : null;
    return { target, lost };
  }
  apply(t, tracked, plan, extra) {
    const { target, lost } = plan;
    const candidates = tracked.visible.slice();
    const found = !!(
      extra &&
      target &&
      compatible({ body: target }, extra.body) &&
      distinct(extra.body, candidates)
    );
    if (found) candidates.push(extra);
    const pairs = [];
    if (this.join)
      for (const v of candidates) {
        if (this.history.has(v.id)) continue;
        for (const [key, p] of lost) {
          if (
            !compatible(p, v.body) ||
            !distinct(
              v.body,
              candidates.filter((q) => q !== v),
            )
          )
            continue;
          pairs.push({ v, key, p });
        }
      }
    let joined = 0;
    for (const { v, key, p } of pairs) {
      if (pairs.some((q) => (q.v === v) !== (q.key === key))) {
        p.blocked = true;
        continue;
      }
      // A patch confirms the location for this frame, but cannot extend
      // its own lifetime. The next raw observation still has to qualify.
      if (v === extra) continue;
      this.history.delete(key);
      this.history.set(v.id, p);
      joined++;
    }
    for (const { id, body } of tracked.visible) {
      const p = this.history.get(id);
      const count = p && !p.blocked && t - p.at <= 0.4 + eps ? p.count + 1 : 1;
      this.history.set(id, { body, at: t, id: p?.id ?? id, count, blocked: tracked.ambiguous });
    }
    const alias = (id) => this.history.get(id)?.id ?? id;
    const visible = tracked.visible.map((v) => ({ ...v, id: alias(v.id) }));
    if (found) {
      const link = pairs.filter((q) => q.v === extra);
      const unique =
        link.length === 1 && !pairs.some((q) => q.v !== extra && q.key === link[0].key);
      if (unique) joined++;
      visible.push({
        ...extra,
        id: unique ? link[0].p.id : 'L' + Math.round(t * 1000),
        local: true,
      });
    }
    const events = tracked.events.map((e) => {
      if (e.repeatPerson != null) return { ...e, repeatPerson: alias(e.repeatPerson) };
      const id = alias(e.person);
      if (id === e.person) return e;
      return { ...e, person: id, detail: e.detail?.replace(/^Quỹ đạo #\d+/, 'Quỹ đạo #' + id) };
    });
    return {
      ...tracked,
      visible,
      primary: alias(tracked.primary),
      events,
      found,
      joined,
      searched: !!target,
    };
  }
}
