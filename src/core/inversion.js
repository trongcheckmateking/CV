// Optional evidence after losing the tracked torso in a crowded frame.
// Require observed poses at both ends and fast, spatially linked motion.
// A predicted point, a crop or missing landmarks alone cannot confirm a fall.
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function invertedLanding(history) {
  const end = history.at(-1);
  if (!end?.body || end.body.up > -0.65) return;
  const start = history.findLastIndex((s) => end.t - s.t >= 0.4 - 1e-6);
  if (start < 2) return;
  const low = history.slice(start);
  if (
    low.length < 3 ||
    low.some((s) => !s.body || s.body.up > -0.65 || distance(end.body, s.body) > 0.12)
  )
    return;
  for (let i = start - 1; i > 0; i--) {
    const a = history[i],
      b = history[i - 1];
    const p = a.body;
    if (!p || !b.body || p.up < 0.82 || b.body.up < 0.82 || distance(p, b.body) > 0.5 * p.length)
      continue;
    if (
      end.body.y - p.y < Math.max(0.23, 1.65 * p.length) ||
      Math.abs(p.x - end.body.x) > 1.6 * p.length
    )
      continue;
    const gap = history.slice(i + 1, start + 1);
    if (!gap.some((s) => !s.body)) continue;
    const motion = gap.filter((s) => s.region && Math.abs(s.region.x - p.x) < 1.6 * p.length);
    const first = motion.find((s) => distance(s.region, p) < 1.4 * p.length);
    const last = motion.findLast((s) => distance(s.region, end.body) < 1.4 * p.length);
    if (!first || !last || first.t >= last.t) continue;
    const burst = gap.filter((s) => s.t >= first.t && s.t <= last.t);
    if (
      burst.length < 3 ||
      burst.some((s, j) => !s.region || (j > 0 && distance(s.region, burst[j - 1].region) > 0.32))
    )
      continue;
    const span = last.t - first.t;
    if (
      last.region.y - first.region.y < Math.max(0.17, 0.3 * span) ||
      last.region.top - first.region.top < 0.12
    )
      continue;
    return {
      kind: 'fall',
      mode: 'inverted',
      start: first.t,
      at: end.t,
      detail:
        'Sau khi mất dấu, vai nằm thấp hơn hông trên ảnh trong nhiều mẫu liên tiếp. Vùng chuyển động hạ nhanh cùng phía. Xem lại để loại trừ nằm xuống.',
    };
  }
}
