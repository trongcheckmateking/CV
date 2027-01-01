import { poseEvidence, explainFall } from './reasons.js';
import { Tracks, features, uniqueBodies, score } from './sequence.js';
import model from './sequence-model.json' with { type: 'json' };
import { SceneDescent } from './descent-window.js';
import descentModel from './descent-model.json' with { type: 'json' };
import { ItemMonitor } from './tracking.js';
export const descentThreshold = 0.93;
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const inArea = (r, x, y) => !!r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
export const labels = {
  fall: 'Nghi ngã',
  still: 'Nằm ít cử động',
  lost: 'Mất dấu sau ngã',
  moving: 'Còn cử động',
  up: 'Đã đứng lại',
  move: 'Đồ vật đổi vị trí',
  carry: 'Đồ vật di chuyển gần người',
  signal: 'Gián đoạn tín hiệu',
};
// A robust local standing scale, not a reconstruction of the floor plane.
export class Room {
  zones = [[], [], []];
  observe(x, b, t) {
    const z = this.zones[Math.max(0, Math.min(2, Math.floor(3 * x)))];
    while (z.length && t - z[0].t > 60) z.shift();
    if (b.up > 0.92 && b.ankle?.y < 1 && b.ankle.y > b.hip.y + 0.85 * b.length) {
      z.push({ t, len: b.length, floor: b.ankle.y, y: b.y });
      if (z.length > 45) z.shift();
    }
    if (z.length < 5) return;
    return {
      length: median(z.map((a) => a.len)),
      floor: median(z.map((a) => a.floor)),
      standingY: median(z.map((a) => a.y)),
    };
  }
}
export class FollowUp {
  states = new Map();
  step(t, people, events) {
    const seen = new Set();
    for (const p of people) {
      const { id, body: b } = p;
      const add = (kind) => events.push({ kind, at: t, id, rest: p.rest });
      seen.add(id);
      let q = this.states.get(id);
      const fell = events.some((e) => e.id === id && e.kind === 'fall');
      const flat = Math.abs(b.up) < 0.56;
      if (!q && (fell || flat)) {
        q = { since: t, last: t, anchor: b };
        this.states.set(id, q);
      }
      if (!q) continue;
      if (fell) q.fell = true;
      const moved =
        Math.hypot(b.x - q.anchor.x, b.y - q.anchor.y) > 0.18 * b.length ||
        Math.abs(b.up - q.anchor.up) > 0.2;
      if (moved || t - q.last > 0.65 || !flat) {
        if (moved && q.fell && !q.moving && t - q.last <= 0.65 && flat) {
          add('moving');
          q.moving = true;
        }
        q.anchor = b;
        q.since = t;
      }
      if (t - q.last > 0.65) q.rose = undefined;
      q.last = t;
      const upright =
        b.up > 0.88 &&
        b.ankle?.y > b.hip.y + 0.8 * b.length &&
        (!p.cal || b.y < p.cal.standingY + 0.5 * p.cal.length);
      if (!upright) q.rose = undefined;
      else q.rose ??= t;
      if (!flat && !q.fell) this.states.delete(id);
      else if (t - q.rose >= 0.8 - 1e-6) {
        add('up');
        this.states.delete(id);
      } else if (flat && t - q.since >= 5 - 1e-6 && !q.still) {
        add('still');
        q.still = true;
      }
    }
    for (const [id, q] of this.states)
      if (!seen.has(id) && t - q.last > 0.65) {
        if (q.fell) events.push({ kind: 'lost', id, at: t });
        this.states.delete(id);
      }
  }
}
export class Watch {
  tracks = new Tracks();
  room = new Room();
  follow = new FollowUp();
  constructor({
    aspect,
    rest,
    items = false,
    rate = 5,
    enhanced = true,
    threshold = descentThreshold,
  }) {
    if (!(aspect > 0 && Number.isFinite(aspect))) throw Error('Sai khung hình.');
    this.scene = new SceneDescent(descentModel, threshold, enhanced);
    this.aspect = aspect;
    this.rest = rest;
    this.items = items ? new ItemMonitor({ rate, continuous: true }) : null;
  }
  step(t, candidates, boxes = [], observation) {
    const events = [];
    const people = this.tracks.step(t, uniqueBodies(candidates, this.aspect));
    return this.finish(t, people, events, boxes, true, observation);
  }
  finish(t, people, events, boxes, classify = false, observation) {
    for (const p of people) {
      const b = p.body;
      p.cal = this.room.observe(b.x / this.aspect, b, t);
      p.rest = inArea(this.rest, b.x / this.aspect, b.y);
      if (!classify) continue;
      p.score = score(features(p.hist), model);
      if (p.score >= model.threshold && t - (p.alert ?? -Infinity) >= 3) {
        p.alert = t;
        events.push({
          kind: 'fall',
          at: t,
          id: p.id,
          x: b.x / this.aspect,
          rest: p.rest,
          score: p.score,
          evidence: poseEvidence(p.hist),
        });
      }
    }
    if (classify && observation) this.scene.combine(t, people, events, observation, this.aspect);
    for (const e of events) if (e.kind === 'fall') e.reason = explainFall(e);
    this.follow.step(t, people, events);
    const items = this.items?.push(t, boxes);
    for (const e of items?.events ?? [])
      events.push({ ...e, kind: e.personNear ? 'carry' : 'move' });
    return {
      events,
      objects: items?.objects ?? [],
      people: people.map(({ id, body, rest, cal, score, recovered }) => ({
        id,
        body,
        rest,
        cal,
        score,
        recovered,
      })),
    };
  }
}
// Motion is checked at each incoming frame even when inference is idle.
export class Cadence {
  last = -Infinity;
  until = 0;
  due(t, change, adaptive, idle = 2) {
    if (change) this.until = t + 1.4;
    this.rate = !adaptive ? 5 : t < this.until ? 8 : idle;
    if (t - this.last < 1 / this.rate - 1e-5) return false;
    this.last = t;
    return true;
  }
}

// The full image is always evaluated. In dual adaptive mode reserve repeated
// crop passes for missing people, with a periodic search for new arrivals.
export class TileSchedule {
  last = -Infinity;
  many = -Infinity;
  observe(clock, people, boxes) {
    if (people.length > 1 || boxes.filter((b) => b.id === 0 && b.confidence >= 0.35).length > 1)
      this.many = clock;
  }
  due(clock, found, budget) {
    if (found >= 2) return false;
    const period = found === 0 || clock - this.many < 1.6 ? 0.25 : 0.625;
    if (budget && clock - this.last < period - 1e-6) return false;
    this.last = clock;
    return true;
  }
}
