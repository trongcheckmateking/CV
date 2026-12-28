// A moving region is a change in pixels, not a tracked person. Require a nearby
// upright reference and independent posture evidence before using its trajectory.
export class Descent {
  samples = [];

  push(t, body, region) {
    if (this.samples.length && t - this.samples.at(-1).t > 0.4) this.samples = [];
    this.samples = this.samples.filter((s) => t - s.t <= 1.8);
    this.samples.push({ t, body, region });
    if (!region) return;

    // Build a contiguous run ending now. A missing region or an upward reversal
    // breaks the run. Three separate observations are required even at low FPS.
    let first = this.samples.length - 1;
    while (first > 0) {
      const a = this.samples[first - 1],
        b = this.samples[first];
      if (
        !a.region ||
        t - a.t > 0.85 ||
        b.t - a.t > 0.4 ||
        b.region.y < a.region.y - 0.015 ||
        Math.abs(b.region.x - a.region.x) > 0.2
      )
        break;
      first--;
    }
    const start = this.samples[first];
    if (this.samples.length - first < 3 || t - start.t < 0.35) return;

    for (let i = 1; i <= first; i++) {
      const prev = this.samples[i - 1],
        ref = this.samples[i];
      const p = ref.body;
      if (!p || !prev.body || p.up < 0.75 || prev.body.up < 0.82) continue;
      const scale = p.length;
      if (
        Math.abs(prev.body.x - p.x) > scale ||
        Math.abs(prev.body.y - p.y) > 0.25 * scale ||
        Math.abs(start.region.x - p.x) > 1.8 * scale ||
        Math.abs(start.region.y - p.y) > 0.75 * scale
      )
        continue;
      const dy = region.y - start.region.y;
      if (
        dy < Math.max(0.13, 0.85 * scale) ||
        region.top - start.region.top < 0.12 ||
        region.y - p.y < scale ||
        Math.abs(region.x - p.x) > 3.2 * scale
      )
        continue;

      const last = this.samples.findLast((s) => s.t > ref.t && s.body);
      if (!last || t - last.t > 0.85) continue;
      const b = last.body;
      if (Math.abs(b.x - region.x) > 1.25 * scale) continue;
      const drop = (b.y - p.y) / scale;
      const shoulderDrop = drop + (p.up - (b.up * b.length) / scale) / 2;
      // Shoulders can end up below the hips in a forward collapse.
      // Require a deeper fall for inverted poses to guard against swaps.
      const prior = this.samples.at(this.samples.indexOf(last) - 1);
      const inverted = b.up < -0.54 && drop >= 1.25 && prior?.body?.up < -0.54;
      const tilted = ((Math.abs(b.up) <= 0.54 && drop >= 0.65) || inverted) && shoulderDrop >= 1.1;
      const lost =
        !body &&
        t - last.t >= 0.25 &&
        (shoulderDrop >= 0.25 || drop >= 0.3) &&
        region.y - p.y >= 1.65 * scale &&
        region.top - p.y >= 0.8 * scale &&
        dy >= Math.max(0.2, 1.35 * scale) &&
        Math.abs(region.x - p.x) < 1.5 * scale;
      if (!tilted && !lost) continue;
      return {
        kind: 'fall',
        mode: tilted ? 'descent' : 'occluded',
        start: start.t,
        at: t,
        detail:
          (tilted
            ? 'Thân nghiêng và vùng chuyển động hạ nhanh.'
            : 'Thân hạ rồi mất dấu. Vùng chuyển động tiếp tục đi xuống, có thể do che khuất.') +
          ' Xem lại để kiểm tra.',
      };
    }
  }
}
