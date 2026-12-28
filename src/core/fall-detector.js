import { rapidDescent, landing } from './motion-evidence.js';
import { Descent } from './descent.js';
import { FallRule } from './fall.js';

// Both paths describe the same person. Re-arm only after a sustained return
// to upright so that a single noisy frame cannot start another episode.
export class FallDetector {
  pose = new FallRule({ stablePose: true });
  recoveredPose = new FallRule({ stablePose: true });
  descent = new Descent();
  blocked = false;
  uprightSince = null;
  last = null;

  push(t, body, region, recovered = null) {
    const visible = body ?? recovered;
    if (this.blocked) {
      if (t - this.last > 0.4 || !visible || visible.up < 0.82) this.uprightSince = null;
      this.last = t;
      if (!visible || visible.up < 0.82) return;
      this.uprightSince ??= t;
      if (t - this.uprightSince < 0.4 - 1e-6) return;
      this.blocked = false;
      this.uprightSince = null;
    }
    const pose = this.pose.push(t, body);
    // Never feed a second model result as a second point in time. Keep the
    // original path intact, including its evidence of missing full-frame poses.
    const extra = this.recoveredPose.push(t, visible);
    const descent = this.descent.push(t, body, region);
    const samples = this.descent.samples;
    const candidate = pose ?? descent;
    let event =
      candidate && rapidDescent(samples, candidate.start - 0.85) ? candidate : landing(samples);
    if (!event && extra && rapidDescent(samples, extra.start - 0.85)) {
      event = {
        ...extra,
        mode: 'recovered',
        detail: 'Tìm lại được tư thế trong vùng chuyển động. ' + extra.detail,
      };
    }
    if (event) {
      this.blocked = true;
      this.last = t;
      this.pose = new FallRule({ stablePose: true });
      this.recoveredPose = new FallRule({ stablePose: true });
      this.descent = new Descent();
      return event;
    }
  }

  finish(t) {
    return this.pose.finish(t);
  }
}
