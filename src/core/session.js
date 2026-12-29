import { ItemMonitor } from './tracking.js';
import { FallDetector } from './fall-detector.js';
import { MultiViewFallDetector } from './multiview.js';
import { torso } from './fall.js';
import { ZoneRule, changeScore, proximity } from './zone.js';

// One session per fixed view. The caller owns decoding, inference, persistence and time.
export class AnalysisSession {
  constructor({ pose, zone, aspect, category, rate = 5, useZoom = false, focus = null }) {
    this.monitor = category ? new ItemMonitor({ rate, zone, category }) : null;
    this.aspect = aspect;
    this.focus = focus;
    this.zone = zone;
    this.fall = pose ? (useZoom ? new MultiViewFallDetector() : new FallDetector()) : null;
    this.area = zone ? new ZoneRule() : null;
    this.base = null;
    this.previous = -1;
  }

  // New target, new fall evidence. The zone and object tracks belong to the scene.
  resetTarget() {
    if (this.fall) this.fall = new this.fall.constructor();
  }

  push(
    seconds,
    points,
    rgba,
    detections = [],
    motion = null,
    recoveredPoints = null,
    shape = null,
    secondary = null,
  ) {
    if (!Number.isFinite(seconds) || seconds < 0 || seconds <= this.previous)
      throw new RangeError('Sample times must be strictly increasing');
    if (
      this.area &&
      (!rgba?.length || rgba.length % 4 || (this.base && this.base.length !== rgba.length))
    )
      throw new RangeError('A consistent RGBA sample is required');
    this.previous = seconds;
    const body = this.fall ? torso(points, this.aspect) : null;
    const events = [];
    const recovered = !body && this.fall ? torso(recoveredPoints, this.aspect) : null;
    const event = this.fall?.push(
      seconds,
      body,
      motion,
      recovered,
      shape,
      secondary,
      this.focus?.crowded,
    );
    if (event) events.push(event);
    let score = 0;
    if (this.area) {
      this.base ??= rgba.slice();
      score = changeScore(this.base, rgba);
      const change = this.area.push(seconds, score, proximity(points, this.zone));
      if (change) events.push(change);
    }
    const tracked = this.monitor?.push(seconds, detections);
    if (tracked) events.push(...tracked.events);
    return {
      objects: tracked?.objects ?? [],
      armed: tracked?.armed ?? 0,
      score,
      hasBody: !!(body || recovered),
      events,
      changed: !!this.area && score >= this.area.threshold,
    };
  }
}
