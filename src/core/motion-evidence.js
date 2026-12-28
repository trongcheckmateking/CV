// A 0.25–0.5 s baseline avoids treating single-frame jitter as a burst.
// Rates are in frame heights per second (positive is down).
export function rapidDescent(samples, since) {
  let observations = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i];
    if (a.t < since || !a.region) continue;
    observations++;
    for (let j = i + 1; j < samples.length; j++) {
      const b = samples[j];
      const dt = b.t - a.t;
      if (dt > 0.5 + 1e-6 || !b.region) break;
      if (dt < 0.25 || Math.abs(a.region.x - b.region.x) > 0.38) continue;
      const speed = (b.region.y - a.region.y) / dt;
      const edgeSpeed = (b.region.top - a.region.top) / dt;
      if ((speed >= 0.32 && edgeSpeed > 0) || (edgeSpeed >= 0.32 && speed >= 0.16)) return true;
    }
  }
  // Allow the posture-only rule on low-contrast video with no measurable track.
  return observations < 3;
}

// A distant person may first become visible to Pose *after* landing.
// Use this path only for sparse poses. Link the end of a coherent descent
// to a nearby, low, sideways or inverted torso, never to empty frames alone.
export function landing(samples) {
  const last = samples.at(-1);
  if (samples.filter((s) => s.body).length > 3) return;
  const pose = samples.findLast((s) => s.body);
  if (!pose || last.t - pose.t > 0.25 || pose.body.up > 0.42) return;
  const b = pose.body;
  for (let i = samples.length - 1; i >= 2; i--) {
    const end = samples[i];
    if (last.t - end.t > 0.45) break;
    if (
      !end.region ||
      Math.abs(b.y - end.region.y) > 0.12 ||
      Math.abs(b.x - end.region.x) > 0.2 ||
      pose.t < end.t - 0.25 ||
      pose.t > end.t + 0.45
    )
      continue;
    for (let j = i - 1; j >= 0; j--) {
      const a = samples[j],
        next = samples[j + 1];
      const dt = end.t - a.t;
      if (
        !a.region ||
        dt > 0.8 + 1e-6 ||
        next.region.y < a.region.y - 0.01 ||
        Math.abs(next.region.x - a.region.x) > 0.2
      )
        break;
      if (
        i - j < 2 ||
        dt < 0.35 ||
        pose.t < a.t ||
        end.region.y - a.region.y < Math.max(0.16, 1.3 * b.length, 0.4 * dt) ||
        end.region.top - a.region.top < 0.12 ||
        b.y - a.region.y < 0.12
      )
        continue;
      if (!rapidDescent(samples.slice(j, i + 1), a.t)) continue;
      return {
        kind: 'fall',
        mode: 'landing',
        start: a.t,
        at: last.t,
        detail:
          'Vùng chuyển động hạ nhanh rồi thấy thân nghiêng gần điểm cuối. Ít mẫu thấy người, cần xem lại.',
      };
    }
  }
}
