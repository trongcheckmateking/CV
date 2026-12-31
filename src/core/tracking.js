import { createByteTrackTracker } from 'supervision-js-trackers';
import { categories } from './yolox.js';

const center = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
const inside = (p, r) => !r || (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
function near(b, p) {
  const gapX = Math.max(b.x - p.x - p.w, p.x - b.x - b.w, 0);
  const gapY = Math.max(b.y - p.y - p.h, p.y - b.y - b.h, 0);
  return gapX < 0.06 && gapY < 0.08;
}

// One tracker per class avoids merging a person and their luggage.
// Warm-up requires repeated observations of a stationary item in the first 3 s.
export class ItemMonitor {
  constructor({ rate, zone = null, category = 'all', continuous = false }) {
    this.continuous = continuous;
    this.rate = rate;
    this.zone = zone;
    this.category = category;
    this.groups = new Map();
    this.items = new Map();
    this.armed = 0;
    this.index = 0;
  }
  push(t, boxes) {
    const people = boxes.filter((b) => b.id === 0 && b.confidence >= 0.35);
    const objects = [],
      events = [];
    for (const b of boxes) {
      if (!b.id || !categories[b.id] || (this.category !== 'all' && Number(this.category) !== b.id))
        continue;
      if (!this.groups.has(b.id))
        this.groups.set(b.id, {
          tracker: createByteTrackTracker({
            frameRate: this.rate,
            minimumConsecutiveFrames: 1,
            assignIdOnSpawn: true,
            highConfidenceDetectionThreshold: 0.3,
            trackActivationThreshold: 0.35,
            minimumIouThreshold: 0.15,
            lostTrackBuffer: 30,
          }),
          observations: [],
        });
      const list = this.groups.get(b.id).observations;
      list.push({
        detectionIndex: list.length,
        confidence: b.confidence,
        box: b,
        rect: { x: b.x * 1000, y: b.y * 1000, width: b.w * 1000, height: b.h * 1000 },
      });
    }
    for (const [id, group] of this.groups) {
      const { assignments } = group.tracker.update(group.observations, this.index);
      for (const { trackerId, detectionIndex } of assignments) {
        const b = group.observations[detectionIndex].box;
        const key = id + '-' + trackerId;
        const p = center(b);
        let state = this.items.get(key);
        if (!state && (this.continuous || t <= 3) && inside(p, this.zone) && b.confidence >= 0.35) {
          state = {
            since: t,
            origin: p,
            w: b.w,
            h: b.h,
            last: t,
            armed: false,
            near: -Infinity,
            out: null,
            reported: false,
          };
          this.items.set(key, state);
        }
        if (!state) continue;
        const gap = t - state.last;
        state.last = t;
        const distance = Math.hypot(
          (p.x - state.origin.x) / Math.max(0.06, state.w),
          (p.y - state.origin.y) / Math.max(0.06, state.h),
        );
        if (people.some((person) => near(b, person))) state.near = t;
        if (!state.armed) {
          if (
            gap > (this.continuous ? 0.65 : 1.5 / this.rate) ||
            distance > 0.25 ||
            !inside(p, this.zone)
          ) {
            this.items.delete(key);
            continue;
          }
          if (t - state.since >= 0.6 - 1e-6 && b.confidence >= 0.3) {
            state.armed = true;
            this.armed++;
          }
        } else {
          if (gap > (this.continuous ? 0.65 : 1.5 / this.rate)) state.out = null;
          // A lost track is not enough for an alert. Require a displaced observation.
          const departed =
            distance >= 0.65 && !state.reported && (!this.zone || !inside(p, this.zone));
          if (!departed) state.out = null;
          else {
            state.out ??= t;
            if (t - state.out >= 0.6 - 1e-6 && b.confidence >= 0.3) {
              state.reported = true;
              const personNear = t - state.near <= 2;
              const item = categories[id] + ' #' + (trackerId + 1);
              events.push({
                kind: 'move',
                start: state.out,
                at: t,
                item,
                personNear,
                detail:
                  item +
                  (this.zone ? ' đã rời vùng chọn. ' : ' đã đổi vị trí. ') +
                  (personNear ? 'Có người ở gần trong 2 giây qua. ' : '') +
                  'Xem lại để xác minh.',
              });
            }
          }
        }
        objects.push({
          ...b,
          track: trackerId + 1,
          armed: state.armed,
          moved: state.reported || state.out !== null,
        });
      }
      group.observations = [];
    }
    for (const [key, state] of this.items) if (t - state.last > 1.5) this.items.delete(key);
    this.index++;
    return { objects, events, armed: this.armed };
  }
}
