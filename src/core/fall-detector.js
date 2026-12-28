import { rapidDescent, landing } from './motion-evidence.js';
import { Descent } from './descent.js';
import { FallRule } from './fall.js';

// Both paths describe the same person. Re-arm only after a sustained return
// to upright so that a single noisy frame cannot start another episode.
export class FallDetector {
  pose = new FallRule({ stablePose: true });
  descent = new Descent();
  blocked = false;
  uprightSince = null;
  last = null;

  push(t, body, region) {
    if (this.blocked) {
      if (t - this.last > 0.4 || !body || body.up < 0.82) this.uprightSince = null;
      this.last = t;
      if (!body || body.up < 0.82) return;
      this.uprightSince ??= t;
      if (t - this.uprightSince < 0.4 - 1e-6) return;
      this.blocked = false;
      this.uprightSince = null;
    }
    const pose = this.pose.push(t, body);
    const descent = this.descent.push(t, body, region);
    const samples = this.descent.samples;
    const candidate = pose ?? descent;
    const event =
      candidate && rapidDescent(samples, candidate.start - 0.85) ? candidate : landing(samples);
    if (event) {
      this.blocked = true;
      this.last = t;
      this.pose = new FallRule({ stablePose: true });
      this.descent = new Descent();
      return event;
    }
  }

  finish(t) {
    return this.pose.finish(t);
  }
}
