import { FallRule, torso } from './fall.js';
import { ZoneRule, changeScore, proximity } from './zone.js';

// One session per fixed view. The caller owns decoding, inference, persistence and time.
export class AnalysisSession {
  constructor({ pose, zone, aspect }) {
    this.aspect = aspect;
    this.zone = zone;
    this.fall = pose ? new FallRule() : null;
    this.area = zone ? new ZoneRule() : null;
    this.base = null;
    this.previous = -1;
  }

  push(seconds, points, rgba) {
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
    const event = this.fall?.push(seconds, body);
    if (event) events.push(event);
    let score = 0;
    if (this.area) {
      this.base ??= rgba.slice();
      score = changeScore(this.base, rgba);
      const change = this.area.push(seconds, score, proximity(points, this.zone));
      if (change) events.push(change);
    }
    return { score, hasBody: !!body, events, changed: !!this.area && score >= this.area.threshold };
  }
}
