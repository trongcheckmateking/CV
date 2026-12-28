// Đo tỷ lệ điểm ảnh đổi màu rõ rệt so với mẫu cố định trên khung hình đầu.
export function changeScore(a, b) {
  let changed = 0;
  for (let i = 0; i < a.length; i += 4) {
    const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
    if (d > 132) changed++;
  }
  return changed / (a.length / 4);
}
export function proximity(points, r) {
  if (!points) return 0;
  // Loại bớt che khuất tạm thời nếu các khớp hoặc chi người đi qua vùng.
  const inside = (x, y, m) => x > r.x - m && y > r.y - m && x < r.x + r.w + m && y < r.y + r.h + m;
  let near = 0;
  for (const [i, j] of [
    [0, 0],
    [11, 12],
    [11, 13],
    [13, 15],
    [12, 14],
    [14, 16],
    [11, 23],
    [12, 24],
    [23, 24],
    [23, 25],
    [25, 27],
    [24, 26],
    [26, 28],
    [11, 24],
    [12, 23],
  ]) {
    const a = points[i],
      b = points[j];
    if (!a || !b || Math.min(a.visibility, b.visibility) < 0.42) continue;
    for (let k = 0; k <= 6; k++) {
      const x = a.x + ((b.x - a.x) * k) / 6,
        y = a.y + ((b.y - a.y) * k) / 6;
      if (inside(x, y, 0.02)) return 2;
      if (inside(x, y, 0.16)) near = 1;
    }
  }
  return near;
}
export class ZoneRule {
  constructor(threshold = 0.35) {
    this.threshold = threshold;
    this.since = null;
    this.restore = null;
    this.blocked = false;
    this.near = -Infinity;
  }
  push(t, score, proximityLevel = 0) {
    if (proximityLevel) this.near = t;
    if (proximityLevel === 2) {
      this.since = null;
      this.restore = null;
      return;
    }
    if (score < this.threshold) {
      this.since = null;
      if (score < this.threshold * 0.65) {
        if (this.restore === null) this.restore = t;
        if (t - this.restore >= 1) this.blocked = false;
      } else this.restore = null;
      return;
    }
    this.restore = null;
    if (this.since === null) this.since = t;
    if (!this.blocked && t - this.since >= 2 - 1e-6) {
      this.blocked = true;
      return {
        kind: 'zone',
        start: this.since,
        at: t,
        detail:
          'Vùng đã đổi ít nhất 2 giây. ' +
          (t - this.near <= 5 ? 'Có người ở gần theo ước lượng tư thế. ' : '') +
          'Kiểm tra đồ vật, che khuất và ánh sáng.',
      };
    }
  }
}
